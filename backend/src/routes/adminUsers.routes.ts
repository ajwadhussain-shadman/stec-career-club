import { Router } from "express";
import { Types } from "mongoose";
import {
  adminOf,
  clearCrPointerForUser,
  handoverCrInSession,
  withOptionalTransaction,
} from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { toIso } from "../lib/cms.js";
import {
  ApiError,
  escapeRegex,
  parseOrThrow,
  parsePagination,
} from "../lib/http.js";
import { mongoDb } from "../lib/mongo.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { CohortModel, DEPARTMENTS } from "../models/Cohort.js";
import { userUpdateSchema } from "../validators/admin.validators.js";
import { notifyUsers } from "../lib/notifications.js";

export const adminUsersRouter: Router = Router();
adminUsersRouter.use(requireAdmin, requireDatabase);

interface RawUser {
  _id: Types.ObjectId;
  name?: string;
  email?: string;
  image?: string | null;
  role?: string;
  status?: string;
  cohortId?: string | null;
  studentId?: string | null;
  pendingChangeSummary?: string | null;
  department?: string | null;
  batchLabel?: string | null;
  phone?: string | null;
  isClubMember?: boolean;
  rejectedReason?: string | null;
  approvedBy?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const users = () => mongoDb.collection<RawUser>("user");

async function cohortSummaryMap(cohortIds: Array<string | null | undefined>) {
  const ids = [...new Set(cohortIds.filter((id): id is string => Boolean(id && /^[a-f\d]{24}$/i.test(id))))].map(
    (id) => new Types.ObjectId(id),
  );
  const docs = ids.length
    ? await CohortModel.find({ _id: { $in: ids } }).lean()
    : [];
  return new Map(
    docs.map((doc) => [
      String(doc._id),
      {
        id: String(doc._id),
        department: doc.department,
        batchNumber: doc.batchNumber,
        batchLabel: doc.batchLabel,
        activeLevelTerm: doc.activeLevelTerm,
        isActive: doc.isActive,
      },
    ]),
  );
}

function serializeUser(user: RawUser, cohortMap: Awaited<ReturnType<typeof cohortSummaryMap>>) {
  const cohortId = user.cohortId ?? null;
  return {
    id: String(user._id),
    name: user.name ?? "",
    email: user.email ?? "",
    image: user.image ?? null,
    role: user.role ?? "STUDENT",
    status: user.status ?? "PENDING",
    cohortId,
    cohort: cohortId ? cohortMap.get(cohortId) ?? null : null,
    studentId: user.studentId ?? null,
    pendingChangeSummary: user.pendingChangeSummary ?? null,
    department: user.department ?? null,
    batchLabel: user.batchLabel ?? null,
    phone: user.phone ?? null,
    // Approved accounts are always members automatically.
    isClubMember: (user.status ?? "PENDING") === "APPROVED" ? true : Boolean(user.isClubMember),
    rejectedReason: user.rejectedReason ?? null,
    approvedBy: user.approvedBy ?? null,
    createdAt: toIso(user.createdAt),
    updatedAt: toIso(user.updatedAt),
  };
}

/* ---------------------------------- List ---------------------------------- */

adminUsersRouter.get("/", async (req, res) => {
  const query = req.query as Record<string, unknown>;
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  const search = typeof query.search === "string" ? query.search.trim() : "";
  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: regex }, { email: regex }, { studentId: regex }];
  }

  if (typeof query.role === "string" && query.role.trim()) {
    filter.role = query.role.trim();
  }
  if (typeof query.status === "string" && query.status.trim()) {
    filter.status = query.status.trim();
  }
  if (typeof query.isClubMember === "string" && query.isClubMember.trim()) {
    filter.isClubMember = query.isClubMember.trim() === "true";
  }

  const department = typeof query.department === "string" ? query.department.trim() : "";
  const batch = typeof query.batch === "string" ? query.batch.trim() : "";
  if (department || batch) {
    const cohortQuery: Record<string, unknown> = {};
    if (department) {
      if (!(DEPARTMENTS as readonly string[]).includes(department)) {
        throw new ApiError(400, "VALIDATION_ERROR", "Invalid department filter.");
      }
      cohortQuery.department = department;
    }
    if (batch) {
      if (/^\d+$/.test(batch)) cohortQuery.batchNumber = Number(batch);
      else cohortQuery.batchLabel = new RegExp(escapeRegex(batch), "i");
    }
    const cohorts = await CohortModel.find(cohortQuery).select("_id").lean();
    if (cohorts.length === 0) {
      res.status(200).json({
        items: [],
        pagination: { page, limit, total: 0, totalPages: 1 },
      });
      return;
    }
    filter.cohortId = { $in: cohorts.map((cohort) => String(cohort._id)) };
  }

  const [docs, total] = await Promise.all([
    users().find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).toArray(),
    users().countDocuments(filter),
  ]);
  const cohortMap = await cohortSummaryMap(docs.map((user) => user.cohortId));

  res.status(200).json({
    items: docs.map((user) => serializeUser(user, cohortMap)),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

/* --------------------------------- Update --------------------------------- */

adminUsersRouter.patch("/:id", async (req, res) => {
  const id = String(req.params.id ?? "");
  if (!/^[a-f\d]{24}$/i.test(id)) {
    throw new ApiError(400, "INVALID_ID", "Invalid user id.");
  }
  const parsed = parseOrThrow(userUpdateSchema, req.body ?? {});
  const userId = new Types.ObjectId(id);
  const target = await users().findOne({ _id: userId });
  if (!target) throw new ApiError(404, "USER_NOT_FOUND", "User not found.");

  const actor = adminOf(res);
  const currentRole = target.role ?? "STUDENT";
  const currentStatus = target.status ?? "PENDING";
  const currentCohortId = target.cohortId ?? null;

  let finalRole = parsed.role ?? currentRole;
  const finalStatus = parsed.status ?? currentStatus;
  const finalCohortId =
    parsed.cohortId !== undefined ? parsed.cohortId : currentCohortId;
  let replacedCrId: string | null = null;
  let replacedCohortLabel = "";

  // A revoked / rejected CR cannot keep the CR role.
  if (currentRole === "CR" && !parsed.role && finalStatus !== "APPROVED") {
    finalRole = "STUDENT";
  }

  // Last-admin protection: never demote, reject or delete the only approved admin.
  if (
    currentRole === "ADMIN" &&
    currentStatus === "APPROVED" &&
    (finalRole !== "ADMIN" || finalStatus !== "APPROVED")
  ) {
    const approvedAdmins = await users().countDocuments({
      role: "ADMIN",
      status: "APPROVED",
    });
    if (approvedAdmins <= 1) {
      throw new ApiError(
        409,
        "LAST_ADMIN_PROTECTION",
        "This is the last approved ADMIN. Promote another admin before changing this account.",
      );
    }
  }

  if (finalRole === "CR" && finalStatus !== "APPROVED") {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "A CR must have status APPROVED. Approve the user first.",
    );
  }
  if (finalRole === "CR" && !finalCohortId) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "A CR must be assigned to a batch. Choose a batch first.",
    );
  }

  let finalCohort: { department: string; batchLabel: string } | null = null;
  if (finalCohortId !== null) {
    if (!/^[a-f\d]{24}$/i.test(finalCohortId)) {
      throw new ApiError(400, "INVALID_ID", "Invalid cohortId.");
    }
    finalCohort = await CohortModel.findById(finalCohortId)
      .select("department batchLabel")
      .lean();
    if (!finalCohort) throw new ApiError(404, "COHORT_NOT_FOUND", "Selected cohort not found.");
  }

  const now = new Date();
  const setFields: Record<string, unknown> = { updatedAt: now };

  if (finalRole === "CR" && finalCohortId) {
    const cohortBefore = await CohortModel.findById(finalCohortId)
      .select("crUserId department batchLabel")
      .lean();
    replacedCrId = cohortBefore?.crUserId ?? null;
    replacedCohortLabel = cohortBefore
      ? `${cohortBefore.department} ${cohortBefore.batchLabel}`
      : "this batch";
    await withOptionalTransaction(async (session) => {
      await handoverCrInSession(new Types.ObjectId(finalCohortId), id, session);
    });
  } else if (currentRole === "CR" && finalRole !== "CR") {
    await clearCrPointerForUser(id, null);
  }

  // Apply the remaining patch fields after any CR handover sync.
  setFields.role = finalRole;
  setFields.status = finalStatus;
  setFields.cohortId = finalCohortId;

  if (parsed.role === "ADMIN" && currentRole !== "ADMIN") {
    // Admins are not tied to a cohort CR pointer.
    await clearCrPointerForUser(id, null);
  }
  if (parsed.role === "ADMIN" && parsed.cohortId === undefined) {
    setFields.cohortId = finalCohortId;
  }

  if (parsed.rejectedReason !== undefined) setFields.rejectedReason = parsed.rejectedReason;
  if (finalStatus !== "PENDING") setFields.pendingChangeSummary = null;
  if (finalStatus === "APPROVED") {
    if (currentStatus !== "APPROVED") setFields.approvedBy = actor.id;
    if (parsed.rejectedReason === undefined) setFields.rejectedReason = null;
  } else if (finalStatus === "REJECTED" && parsed.status === "REJECTED") {
    setFields.approvedBy = actor.id;
  }
  // Keep profile labels in step with the assigned batch when an admin picks one.
  if (finalCohort) {
    setFields.department = finalCohort.department;
    setFields.batchLabel = finalCohort.batchLabel;
  }

  // Every approved account is automatically a club member. No separate
  // membership application or fee is required, regardless of old client input.
  setFields.isClubMember = finalStatus === "APPROVED";

  let updated: RawUser | null;
  try {
    updated = await users().findOneAndUpdate(
      { _id: userId },
      { $set: setFields },
      { returnDocument: "after" },
    );
  } catch (error) {
    if (error instanceof Error && /E11000/.test(error.message)) {
      throw new ApiError(409, "CONFLICT", "That value conflicts with another user.");
    }
    throw error;
  }
  if (!updated) throw new ApiError(404, "USER_NOT_FOUND", "User not found.");

  const changedKeys = Object.keys(parsed);
  await writeAuditLog({
    actor,
    action: AUDIT.USER_UPDATED,
    targetEntity: "User",
    targetId: id,
    targetCohortId: finalCohortId,
    summary: `Updated ${updated.email ?? id}: ${changedKeys.join(", ")} (role ${currentRole} -> ${finalRole}, status ${currentStatus} -> ${finalStatus}).`,
  });

  if (currentStatus !== finalStatus) {
    if (finalStatus === "APPROVED") {
      await notifyUsers({
        recipientUserIds: [id],
        type: "ACCOUNT_APPROVED",
        title: "Your account is approved",
        message: "Your Career Club STEC account is now approved. Open Academics to see your classes and notes.",
        href: "/academics",
        actorUserId: actor.id,
        cohortId: finalCohortId,
        dedupeKey: `account-approved:${id}:${new Date().getTime()}`,
      });
    } else if (finalStatus === "REJECTED") {
      await notifyUsers({
        recipientUserIds: [id],
        type: "ACCOUNT_REJECTED",
        title: "Your account was not approved",
        message: `Your account was not approved.${updated.rejectedReason ? ` Reason: ${updated.rejectedReason}` : ""}`,
        href: "/portal",
        actorUserId: actor.id,
        cohortId: finalCohortId,
        dedupeKey: `account-rejected:${id}:${new Date().getTime()}`,
      });
    }
  }
  if (currentRole !== finalRole) {
    const roleCopy =
      finalRole === "CR"
        ? { title: "You were assigned as CR", message: "You can now confirm classes and manage your batch in the CR Panel.", href: "/cr" }
        : finalRole === "ADMIN"
          ? { title: "You were given admin access", message: "You can now open the Admin Panel to manage the club website.", href: "/admin" }
          : { title: "Your role changed to student", message: "Open the Student Portal to see your classes, notes and notices.", href: "/portal" };
    await notifyUsers({
      recipientUserIds: [id],
      type: "ROLE_CHANGED",
      ...roleCopy,
      actorUserId: actor.id,
      cohortId: finalCohortId,
      dedupeKey: `role-changed:${id}:${finalRole}:${new Date().getTime()}`,
    });
  }
  if (String(currentCohortId ?? "") !== String(finalCohortId ?? "")) {
    const batchLabel = [updated.department, updated.batchLabel].filter(Boolean).join(" ") || "a new batch";
    await notifyUsers({
      recipientUserIds: [id],
      type: "COHORT_CHANGED",
      title: "Your batch was updated",
      message: `You are now assigned to ${batchLabel}.`,
      href: "/portal",
      actorUserId: actor.id,
      cohortId: finalCohortId,
      dedupeKey: `cohort-changed:${id}:${String(finalCohortId ?? "none")}:${new Date().getTime()}`,
    });
  }
  if (replacedCrId && replacedCrId !== id) {
    const oldOid = Types.ObjectId.isValid(replacedCrId)
      ? new Types.ObjectId(replacedCrId)
      : null;
    const oldCr = oldOid
      ? await users().findOne({ _id: oldOid }, { projection: { role: 1 } })
      : null;
    if (oldCr && oldCr.role !== "CR") {
      await notifyUsers({
        recipientUserIds: [replacedCrId],
        type: "ROLE_CHANGED",
        title: "You are now a student",
        message: `Your CR role for ${replacedCohortLabel} was updated.`,
        href: "/portal",
        actorUserId: actor.id,
        cohortId: finalCohortId,
        dedupeKey: `cr-removed:${String(finalCohortId ?? "none")}:${replacedCrId}:${Date.now()}`,
      });
    }
  }

  const cohortMap = await cohortSummaryMap([updated.cohortId]);
  res.status(200).json({ item: serializeUser(updated, cohortMap) });
});
