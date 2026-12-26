import { Router } from "express";
import { Types } from "mongoose";
import { fromNodeHeaders } from "better-auth/node";
import { auth, isAuthConfigured } from "../lib/auth.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { ApiError, parseOrThrow } from "../lib/http.js";
import { mongoDb } from "../lib/mongo.js";
import { enforceRateLimit } from "../lib/rateLimit.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { CohortModel } from "../models/Cohort.js";
import { meCohortUpdateSchema } from "../validators/me.validators.js";
import { notifyApprovalRequest } from "../lib/notifications.js";

export const meRouter: Router = Router();

interface RawSelfUser {
 _id: Types.ObjectId;
 name?: string | null;
 email?: string | null;
 role?: string | null;
 status?: string | null;
 cohortId?: string | null;
 department?: string | null;
 batchLabel?: string | null;
 studentId?: string | null;
}

const DEPARTMENT_SHORT_LABEL: Record<string, string> = {
 YARN: "Yarn",
 FABRIC: "Fabric",
 WET_PROCESS: "Wet Process",
 APPAREL: "Apparel",
};

function formatBatchSummary(department: unknown, batchLabel: unknown): string {
 const deptCode = String(department ?? "").trim();
 const batch = String(batchLabel ?? "").trim();
 const departmentLabel = DEPARTMENT_SHORT_LABEL[deptCode] ?? deptCode;
 const joined = [departmentLabel, batch].filter(Boolean).join(" ");
 return joined || "Not set";
}

/**
 * Protected test route: returns the signed-in user (including the custom
 * role / status / cohortId / studentId / isClubMember fields) or 401.
 */
meRouter.get("/", async (req, res) => {
 if (!isAuthConfigured()) {
  res.status(503).json({
   error: "AUTH_NOT_CONFIGURED",
   message:
    "Auth is not configured yet. Fill in MONGODB_URI in backend/.env, then restart the server.",
  });
  return;
 }

 const session = await auth.api.getSession({
  headers: fromNodeHeaders(req.headers),
 });

 if (!session) {
  res.status(401).json({
   error: "UNAUTHORIZED",
   message: "You are not signed in.",
  });
  return;
 }

 const sessionUserId = String(session.user.id);
 const hasPassword = /^[a-f\d]{24}$/i.test(sessionUserId)
  ? Boolean(
     await mongoDb.collection("account").findOne(
      { userId: new Types.ObjectId(sessionUserId), providerId: "credential" },
      { projection: { _id: 1 } },
     ),
    )
  : false;

 res.status(200).json({
  user: session.user,
  hasPassword,
  session: {
   id: session.session.id,
   createdAt: session.session.createdAt,
   expiresAt: session.session.expiresAt,
  },
 });
});

/**
 * Lets a STUDENT set or change their Department & Batch. The matched active
 * Cohort document is the source of truth for department, batch and level.
 * Any accepted change resets the account to PENDING and clears club membership
 * so all /api/portal/* access stops until the new batch's CR or an Admin
 * approves the student again. CR/ADMIN batch bindings are Admin-managed.
 */
meRouter.patch("/cohort", requireDatabase, async (req, res) => {
 if (!enforceRateLimit(req, res, { scope: "me-cohort", limit: 20, windowMs: 10 * 60_000 })) {
  return;
 }
 if (!isAuthConfigured()) {
  throw new ApiError(
   503,
   "AUTH_NOT_CONFIGURED",
   "Sign-in is not set up yet. Ask the developer to finish setting up login.",
  );
 }

 const session = await auth.api.getSession({
  headers: fromNodeHeaders(req.headers),
 });
 if (!session) {
  throw new ApiError(401, "UNAUTHORIZED", "Please sign in to continue.");
 }
 if (!/^[a-f\d]{24}$/i.test(session.user.id)) {
  throw new ApiError(401, "UNAUTHORIZED", "Your session is not linked to a valid account. Please sign in again.");
 }

 const userId = new Types.ObjectId(session.user.id);
 const users = mongoDb.collection<RawSelfUser>("user");
 const raw = await users.findOne({ _id: userId });
 if (!raw) {
  throw new ApiError(401, "UNAUTHORIZED", "Your account could not be found. Please sign in again.");
 }

 const parsed = parseOrThrow(meCohortUpdateSchema, req.body ?? {});
 const role = raw.role ?? "STUDENT";
 if (role === "ADMIN") {
  throw new ApiError(
   403,
   "ADMIN_BATCH_LOCKED",
   "Admins change batches inside Batches & Departments in the Admin Panel.",
  );
 }
 if (role === "CR") {
  throw new ApiError(
   403,
   "CR_BATCH_LOCKED",
   "You are currently assigned as CR for your batch. Ask an Admin to change your CR assignment before switching batches.",
  );
 }
 if (role !== "STUDENT") {
  throw new ApiError(403, "FORBIDDEN", "Only student accounts can change their Department and Batch here.");
 }

 const cohort = await CohortModel.findById(parsed.cohortId).lean();
 if (!cohort) {
  throw new ApiError(404, "COHORT_NOT_FOUND", "That batch could not be found. Refresh the page and try again.");
 }
 if (cohort.isActive !== true) {
  throw new ApiError(400, "COHORT_INACTIVE", "That Department and Batch is not active right now. Choose an active batch.");
 }

 const targetCohortId = String(cohort._id);
 const normalizedStudentId = parsed.studentId?.trim().toUpperCase();
 const currentStudentId = String(raw.studentId ?? "").trim().toUpperCase();
 const nextStudentId = normalizedStudentId ?? currentStudentId;
 const studentIdChanged = nextStudentId !== currentStudentId;
 const sameCohort = String(raw.cohortId ?? "") === targetCohortId;

 // Return the no-op error only when both cohortId and normalized Student ID
 // are identical to the current record. A Student ID-only correction, or any
 // batch change, must succeed and reset approval.
 if (sameCohort && !studentIdChanged) {
  throw new ApiError(
   400,
   "COHORT_UNCHANGED",
   "You are already assigned to this department and batch.",
  );
 }

 if (normalizedStudentId) {
  const duplicate = await users.findOne({
   studentId: normalizedStudentId,
   _id: { $ne: userId },
  });
  if (duplicate) {
   throw new ApiError(
    409,
    "STUDENT_ID_TAKEN",
    "That Student ID is already linked to another account. Check the number or contact the club team.",
   );
  }
 }

 const batchChanged =
  !sameCohort ||
  raw.department !== cohort.department ||
  raw.batchLabel !== cohort.batchLabel;
 const oldBatchSummary = formatBatchSummary(raw.department, raw.batchLabel);
 const newBatchSummary = formatBatchSummary(cohort.department, cohort.batchLabel);
 const oldStudentId = currentStudentId || "Not set";
 const newStudentId = nextStudentId || "Not set";
 let pendingChangeSummary: string;
 if (batchChanged && studentIdChanged) {
  pendingChangeSummary = `Changed from ${oldBatchSummary}, ID ${oldStudentId} to ${newBatchSummary}, ID ${newStudentId}`;
 } else if (batchChanged) {
  pendingChangeSummary = `Changed from ${oldBatchSummary} to ${newBatchSummary}`;
 } else {
  pendingChangeSummary = `Updated Student ID from ${oldStudentId} to ${newStudentId}`;
 }

 const now = new Date();
 const setFields: Record<string, unknown> = {
  cohortId: targetCohortId,
  department: cohort.department,
  batchLabel: cohort.batchLabel,
  pendingChangeSummary,
  status: "PENDING",
  isClubMember: false,
  rejectedReason: null,
  approvedBy: null,
  updatedAt: now,
 };
 if (normalizedStudentId !== undefined) setFields.studentId = normalizedStudentId;

 await users.updateOne({ _id: userId }, { $set: setFields });

 await writeAuditLog({
  actor: { id: session.user.id, role: "STUDENT" },
  action: AUDIT.STUDENT_COHORT_CHANGED,
  targetEntity: "User",
  targetId: session.user.id,
  targetCohortId,
  summary: `${pendingChangeSummary}; approval reset to PENDING.`,
 });
 await notifyApprovalRequest({
  cohortId: targetCohortId,
  studentName: String(raw.name ?? session.user.name ?? session.user.email ?? "A student"),
  summary: pendingChangeSummary,
  isUpdate: true,
  actorUserId: session.user.id,
 });

 res.status(200).json({
  success: true,
  status: "PENDING",
  cohortId: targetCohortId,
  pendingChangeSummary,
 });
});
