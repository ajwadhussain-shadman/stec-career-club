import { Router } from "express";
import { Types } from "mongoose";
import { adminOf, handoverCrInSession, withOptionalTransaction } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { serializeCohort } from "../lib/cms.js";
import { ApiError, assertValidObjectId, parseOrThrow } from "../lib/http.js";
import { mongoDb } from "../lib/mongo.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { CohortModel, type CohortShape } from "../models/Cohort.js";
import { cohortCreateSchema, cohortUpdateSchema } from "../validators/admin.validators.js";
import { notifyUsers } from "../lib/notifications.js";

export const adminCohortsRouter: Router = Router();
adminCohortsRouter.use(requireAdmin, requireDatabase);

const DEPT_ORDER: Record<string, number> = {
  YARN: 0,
  FABRIC: 1,
  WET_PROCESS: 2,
  APPAREL: 3,
};

adminCohortsRouter.get("/", async (_req, res) => {
  const docs = (await CohortModel.find({}).lean()) as unknown as (CohortShape & {
    _id: Types.ObjectId;
  })[];

  docs.sort(
    (a, b) =>
      a.batchNumber - b.batchNumber ||
      (DEPT_ORDER[a.department] ?? 9) - (DEPT_ORDER[b.department] ?? 9),
  );

  const crIds = docs
    .map((doc) => doc.crUserId)
    .filter((value): value is string => Boolean(value && Types.ObjectId.isValid(value)))
    .map((value) => new Types.ObjectId(value));

  const users = crIds.length
    ? await mongoDb
        .collection("user")
        .find({ _id: { $in: crIds } }, { projection: { name: 1, email: 1 } })
        .toArray()
    : [];
  const userMap = new Map(users.map((user) => [String(user._id), { id: String(user._id), name: String(user.name ?? ""), email: String(user.email ?? "") }]));

  res.status(200).json({
    items: docs.map((doc) => ({
      ...serializeCohort(doc as unknown as CohortShape),
      crUser: doc.crUserId ? userMap.get(doc.crUserId) ?? null : null,
    })),
  });
});

adminCohortsRouter.post("/", async (req, res) => {
  const parsed = parseOrThrow(cohortCreateSchema, req.body ?? {});
  const existing = await CohortModel.exists({
    department: parsed.department,
    batchNumber: parsed.batchNumber,
  });
  if (existing) {
    throw new ApiError(
      409,
      "COHORT_EXISTS",
      `A ${parsed.department} cohort for batch ${parsed.batchNumber} already exists.`,
    );
  }

  const doc = await CohortModel.create({ ...parsed, crUserId: null });
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.COHORT_CREATED,
    targetEntity: "Cohort",
    targetId: String(doc._id),
    targetCohortId: String(doc._id),
    summary: `Created cohort ${parsed.department} ${parsed.batchLabel} (${parsed.activeLevelTerm || "no level/term"}).`,
  });

  res.status(201).json({ item: serializeCohort(doc.toObject() as unknown as CohortShape) });
});

adminCohortsRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "cohort id");
  const parsed = parseOrThrow(cohortUpdateSchema, req.body ?? {});
  const existing = await CohortModel.findById(id).lean();
  if (!existing) throw new ApiError(404, "COHORT_NOT_FOUND", "Cohort not found.");

  const actor = adminOf(res);
  const cohortOid = new Types.ObjectId(id);
  const hasCrChange = Object.prototype.hasOwnProperty.call(parsed, "crUserId");
  const fields: Record<string, unknown> = {};
  for (const key of ["batchLabel", "session", "activeLevelTerm", "isActive"] as const) {
    if (parsed[key] !== undefined) fields[key] = parsed[key];
  }

  let oldCrUserId = existing.crUserId ?? null;
  let newCrUserId = hasCrChange ? parsed.crUserId ?? null : oldCrUserId;

  await withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    if (hasCrChange) {
      const result = await handoverCrInSession(cohortOid, newCrUserId, session);
      oldCrUserId = result.oldCrUserId;
      newCrUserId = result.newCrUserId;
      // Keep the acting user's cohort pointer aligned with the handover.
    }
    if (Object.keys(fields).length > 0) {
      await CohortModel.updateOne(
        { _id: cohortOid },
        { $set: { ...fields, updatedAt: new Date() } },
        opts,
      );
    }
  });

  const updated = await CohortModel.findById(id).lean();
  if (!updated) throw new ApiError(404, "COHORT_NOT_FOUND", "Cohort not found.");

  // Keep the assigned CR's profile labels aligned when cohort details change.
  if (updated.crUserId && /^[a-f\d]{24}$/i.test(String(updated.crUserId))) {
    await mongoDb
      .collection("user")
      .updateOne(
        { _id: new Types.ObjectId(String(updated.crUserId)) },
        {
          $set: {
            role: "CR",
            cohortId: id,
            department: updated.department,
            batchLabel: updated.batchLabel,
            updatedAt: new Date(),
          },
        },
      );
  }

  const crChanged = hasCrChange && oldCrUserId !== newCrUserId;
  await writeAuditLog({
    actor,
    action: crChanged ? AUDIT.CR_HANDOVER : AUDIT.COHORT_UPDATED,
    targetEntity: "Cohort",
    targetId: id,
    targetCohortId: id,
    summary: crChanged
      ? `CR handover for ${updated.department} ${updated.batchLabel}: ${oldCrUserId ?? "none"} -> ${newCrUserId ?? "none"}; routines/approvals preserved.`
      : `Updated cohort ${updated.department} ${updated.batchLabel}${Object.keys(fields).length ? ` (${Object.keys(fields).join(", ")})` : ""}.`,
  });
  if (crChanged && newCrUserId) {
    await notifyUsers({
      recipientUserIds: [newCrUserId],
      type: "ROLE_CHANGED",
      title: "You were assigned as CR",
      message: `You are now the CR for ${updated.department} ${updated.batchLabel}.`,
      href: "/cr",
      actorUserId: actor.id,
      cohortId: id,
      dedupeKey: `cr-assigned:${id}:${newCrUserId}:${Date.now()}`,
    });
  }
  if (crChanged && oldCrUserId && oldCrUserId !== newCrUserId) {
    const oldOid = Types.ObjectId.isValid(oldCrUserId)
      ? new Types.ObjectId(oldCrUserId)
      : null;
    const oldUser = oldOid
      ? await mongoDb.collection("user").findOne({ _id: oldOid }, { projection: { role: 1 } })
      : null;
    if (oldUser && oldUser.role !== "CR") {
      await notifyUsers({
        recipientUserIds: [oldCrUserId],
        type: "ROLE_CHANGED",
        title: "You are now a student",
        message: `Your CR role for ${updated.department} ${updated.batchLabel} was updated.`,
        href: "/portal",
        actorUserId: actor.id,
        cohortId: id,
        dedupeKey: `cr-removed:${id}:${oldCrUserId}:${Date.now()}`,
      });
    }
  }

  res.status(200).json({ item: serializeCohort(updated as unknown as CohortShape) });
});
