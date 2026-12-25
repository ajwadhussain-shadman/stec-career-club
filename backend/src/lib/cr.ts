import { Types } from "mongoose";
import { toIso } from "./cms.js";
import { ApiError, isValidObjectId } from "./http.js";
import type { CrUser } from "../middleware/requireCrUser.js";
import { CohortModel, type CohortShape, type Department } from "../models/Cohort.js";

type WithId<T> = T & { _id: Types.ObjectId };

export interface CrCohortView {
 id: string;
 department: Department;
 batchNumber: number;
 batchLabel: string;
 session: string;
 activeLevelTerm: string;
 isActive: boolean;
}

export interface CrContext {
 actor: CrUser;
 cohortDoc: WithId<CohortShape>;
 cohort: CrCohortView;
 cohortId: string;
}

export interface RawCrStudent {
 _id: Types.ObjectId;
 name?: string | null;
 email?: string | null;
 image?: string | null;
 role?: string | null;
 status?: string | null;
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

export function serializeCrCohort(doc: WithId<CohortShape>): CrCohortView {
 return {
  id: String(doc._id),
  department: doc.department,
  batchNumber: doc.batchNumber,
  batchLabel: doc.batchLabel,
  session: doc.session,
  activeLevelTerm: doc.activeLevelTerm,
  isActive: doc.isActive,
 };
}

export function serializeCrStudent(doc: RawCrStudent) {
 const status = doc.status ?? "PENDING";
 return {
  id: String(doc._id),
  name: doc.name ?? "",
  email: doc.email ?? "",
  image: doc.image ?? null,
  role: doc.role ?? "STUDENT",
  status,
  cohortId: doc.cohortId ? String(doc.cohortId) : null,
  studentId: doc.studentId ?? null,
  pendingChangeSummary: doc.pendingChangeSummary ?? null,
  department: doc.department ?? null,
  batchLabel: doc.batchLabel ?? null,
  phone: doc.phone ?? "",
  isClubMember: status === "APPROVED" ? true : Boolean(doc.isClubMember),
  rejectedReason: doc.rejectedReason ?? null,
  approvedBy: doc.approvedBy ?? null,
  createdAt: toIso(doc.createdAt),
  updatedAt: toIso(doc.updatedAt),
 };
}

/**
 * Resolves the batch for a CR route.
 * - CR: always uses the user record's cohortId and double-checks that the
 *   Cohort still points back to this CR. Never trusts a query cohortId.
 * - ADMIN: may pass a preview/manage cohortId; otherwise their own assigned
 *   cohort (if any) is used. Missing or unknown batches return clean errors.
 */
export async function resolveCrContext(
 actor: CrUser,
 requestedCohortId?: string,
): Promise<CrContext> {
 if (actor.role === "CR") {
  if (!actor.cohortId || !isValidObjectId(actor.cohortId)) {
   throw new ApiError(
    409,
    "CR_NO_BATCH",
    "Your CR account is not linked to a batch yet. Ask a club admin to assign your batch.",
   );
  }
  if (requestedCohortId && requestedCohortId !== actor.cohortId) {
   throw new ApiError(
    403,
    "COHORT_FORBIDDEN",
    "You can only open your own batch.",
   );
  }
  const doc = await CohortModel.findById(actor.cohortId).lean();
  if (!doc) {
   throw new ApiError(
    409,
    "CR_NO_BATCH",
    "Your CR account is not linked to a batch yet. Ask a club admin to assign your batch.",
   );
  }
  const cohortDoc = doc as unknown as WithId<CohortShape>;
  if (!cohortDoc.crUserId || String(cohortDoc.crUserId) !== actor.id) {
   throw new ApiError(
    403,
    "CR_NOT_ASSIGNED",
    "You are no longer the CR for this batch. Refresh the page or contact a club admin.",
   );
  }
  return {
   actor,
   cohortDoc,
   cohort: serializeCrCohort(cohortDoc),
   cohortId: String(cohortDoc._id),
  };
 }

 const targetCohortId = requestedCohortId ?? actor.cohortId;
 if (!targetCohortId) {
  throw new ApiError(400, "COHORT_REQUIRED", "Choose a batch before opening the CR panel.");
 }
 if (!isValidObjectId(targetCohortId)) {
  throw new ApiError(400, "VALIDATION_ERROR", "That batch id is not valid.");
 }
 const doc = await CohortModel.findById(targetCohortId).lean();
 if (!doc) {
  throw new ApiError(404, "COHORT_NOT_FOUND", "That batch could not be found.");
 }
 const cohortDoc = doc as unknown as WithId<CohortShape>;
 return {
  actor,
  cohortDoc,
  cohort: serializeCrCohort(cohortDoc),
  cohortId: String(cohortDoc._id),
 };
}

/** Event ideas have no batch field, so scope by submitter for CRs; admins see all CR ideas. */
export function crEventScope(actor: CrUser): Record<string, unknown> {
 if (actor.role === "CR") return { submittedBy: actor.id };
 return { submittedBy: { $ne: null } };
}
