import mongoose, { Types, type ClientSession } from "mongoose";
import { mongoDb } from "./mongo.js";
import { ApiError } from "./http.js";
import type { AdminUser } from "../middleware/requireAdmin.js";
import type { Response } from "express";

export function adminOf(res: Response): AdminUser {
  const actor = res.locals.adminUser;
  if (!actor) throw new ApiError(401, "UNAUTHORIZED", "Admin session required.");
  return actor;
}

export function toObjectId(value: string, label = "id"): Types.ObjectId {
  if (!Types.ObjectId.isValid(value) || !/^[a-f\d]{24}$/i.test(value)) {
    throw new ApiError(400, "INVALID_ID", `Invalid ${label}.`);
  }
  return new Types.ObjectId(value);
}

function isTransactionUnsupported(error: unknown): boolean {
  if (error instanceof ApiError) return false;
  const message = error instanceof Error ? error.message : String(error);
  return /transaction/i.test(message) && /(not supported|only allowed|replica set|standalone|Transaction numbers)/i.test(message);
}

/**
 * Runs a multi-document mutation inside a MongoDB transaction when the
 * deployment supports it (Atlas M0 replica set), falling back to sequential
 * writes on standalone test servers.
 */
export async function withOptionalTransaction<T>(
  fn: (session: ClientSession | null) => Promise<T>,
): Promise<T> {
  let session: ClientSession | null = null;
  try {
    session = await mongoose.startSession();
  } catch {
    return fn(null);
  }

  try {
    let result!: T;
    try {
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } catch (error) {
      if (!isTransactionUnsupported(error)) throw error;
      return await fn(null);
    }
  } finally {
    await session.endSession().catch(() => undefined);
  }
}

export interface CohortHandoverResult {
  cohort: Record<string, unknown> & { _id: Types.ObjectId; crUserId?: string | null };
  oldCrUserId: string | null;
  newCrUserId: string | null;
}

const usersCollection = () => mongoDb.collection("user");
const cohortsCollection = () => mongoDb.collection("cohorts");

/**
 * Atomic CR handover for one cohort. Must run inside withOptionalTransaction:
 *  - new CR must be an APPROVED non-ADMIN user;
 *  - new CR becomes role CR and is bound to this cohort;
 *  - any other cohort previously led by the new CR loses its pointer;
 *  - the old CR is demoted to STUDENT unless they still lead another cohort;
 *  - pass newCrUserId = null to revoke the current CR.
 * Routines, overrides, resources and approvals stay attached to cohortId.
 */
export async function handoverCrInSession(
  cohortId: Types.ObjectId,
  newCrUserId: string | null,
  session: ClientSession | null,
): Promise<CohortHandoverResult> {
  const opts = session ? { session } : {};
  const cohort = await cohortsCollection().findOne({ _id: cohortId }, opts);
  if (!cohort) throw new ApiError(404, "COHORT_NOT_FOUND", "Cohort not found.");

  const oldCrUserId = (cohort.crUserId as string | null | undefined) ?? null;
  const now = new Date();

  if (newCrUserId) {
    const newCrOid = toObjectId(newCrUserId, "crUserId");
    const newCr = await usersCollection().findOne({ _id: newCrOid }, opts);
    if (!newCr) throw new ApiError(404, "USER_NOT_FOUND", "Selected CR user was not found.");
    if (newCr.role === "ADMIN") {
      throw new ApiError(400, "INVALID_CR_USER", "Administrators cannot be assigned as CR.");
    }
    if (newCr.status !== "APPROVED") {
      throw new ApiError(400, "INVALID_CR_USER", "The CR must be an APPROVED user.");
    }

    if (newCrUserId !== oldCrUserId) {
      // New CR can lead only this cohort: clear any previous cohort pointer.
      await cohortsCollection().updateMany(
        { crUserId: newCrUserId, _id: { $ne: cohortId } },
        { $set: { crUserId: null, updatedAt: now } },
        opts,
      );
      await usersCollection().updateOne(
        { _id: newCrOid },
        {
          $set: {
            role: "CR",
            cohortId: String(cohortId),
            department: cohort.department,
            batchLabel: cohort.batchLabel,
            updatedAt: now,
          },
        },
        opts,
      );

      // Demote the old CR only if they no longer lead any other cohort.
      if (oldCrUserId && oldCrUserId !== newCrUserId && Types.ObjectId.isValid(oldCrUserId)) {
        const other = await cohortsCollection().findOne(
          { crUserId: oldCrUserId, _id: { $ne: cohortId } },
          opts,
        );
        if (!other) {
          await usersCollection().updateOne(
            { _id: new Types.ObjectId(oldCrUserId), role: "CR" },
            { $set: { role: "STUDENT", updatedAt: now } },
            opts,
          );
        }
      }
    } else {
      // Re-assigning the same CR: make sure role and cohort stay in sync.
      await usersCollection().updateOne(
        { _id: newCrOid },
        {
          $set: {
            role: "CR",
            cohortId: String(cohortId),
            department: cohort.department,
            batchLabel: cohort.batchLabel,
            updatedAt: now,
          },
        },
        opts,
      );
    }
  } else if (oldCrUserId && Types.ObjectId.isValid(oldCrUserId)) {
    const other = await cohortsCollection().findOne(
      { crUserId: oldCrUserId, _id: { $ne: cohortId } },
      opts,
    );
    if (!other) {
      await usersCollection().updateOne(
        { _id: new Types.ObjectId(oldCrUserId), role: "CR" },
        { $set: { role: "STUDENT", updatedAt: now } },
        opts,
      );
    }
  }

  await cohortsCollection().updateOne(
    { _id: cohortId },
    { $set: { crUserId: newCrUserId, updatedAt: now } },
    opts,
  );

  const updated = await cohortsCollection().findOne({ _id: cohortId }, opts);
  return {
    cohort: updated as CohortHandoverResult["cohort"],
    oldCrUserId,
    newCrUserId,
  };
}

/** Clears a CR pointer on any cohort that references this user (revoke/demote). */
export async function clearCrPointerForUser(
  userId: string,
  session: ClientSession | null,
): Promise<void> {
  await cohortsCollection().updateMany(
    { crUserId: userId },
    { $set: { crUserId: null, updatedAt: new Date() } },
    session ? { session } : {},
  );
}

/**
 * Bulk-reorders documents in a collection from a complete ordered id array.
 * Rejects duplicates, missing ids or ids outside the scope (REORDER_MISMATCH).
 */
export async function reorderCollection(
  collectionName: string,
  orderField: string,
  orderedIds: string[],
  scopeFilter: Record<string, unknown> = {},
): Promise<void> {
  const collection = mongoDb.collection(collectionName);
  const docs = await collection.find(scopeFilter).project({ _id: 1 }).toArray();
  const existingIds = docs.map((doc) => String(doc._id));
  const existingSet = new Set(existingIds);
  const uniqueOrdered = new Set(orderedIds);

  if (
    orderedIds.length !== existingIds.length ||
    uniqueOrdered.size !== orderedIds.length ||
    orderedIds.some((id) => !existingSet.has(id))
  ) {
    throw new ApiError(
      400,
      "REORDER_MISMATCH",
      "orderedIds must contain every record id exactly once.",
    );
  }

  const now = new Date();
  await collection.bulkWrite(
    orderedIds.map((id, index) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(id), ...scopeFilter },
        update: { $set: { [orderField]: index, updatedAt: now } },
      },
    })),
  );
}
