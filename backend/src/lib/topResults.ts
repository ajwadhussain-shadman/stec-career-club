import { Types } from "mongoose";
import { serializeImage } from "./cms.js";
import { ApiError, isValidObjectId } from "./http.js";
import { CohortModel, type Department } from "../models/Cohort.js";
import type { TopResultShape } from "../models/TopResult.js";

export function serializeTopResult(
  doc: TopResultShape & { _id?: unknown },
  options: { admin?: boolean } = {},
) {
  return {
    id: doc._id ? String(doc._id) : "",
    entryType: doc.entryType,
    studentName: doc.studentName ?? "",
    title: doc.title ?? "",
    department: doc.department,
    cohortId: doc.cohortId ? String(doc.cohortId) : null,
    batchLabel: doc.batchLabel ?? "",
    levelTerm: doc.levelTerm ?? "",
    rankLabel: doc.rankLabel ?? "",
    gpa: doc.gpa ?? "",
    note: doc.note ?? "",
    photo: serializeImage(doc.photo, options),
    visibility: doc.visibility,
    isActive: doc.isActive,
    displayOrder: doc.displayOrder ?? 0,
    postedBy: doc.postedBy ? String(doc.postedBy) : "",
    postedByRole: doc.postedByRole,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : null,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : null,
  };
}

export function assertTopResultEntryFields(
  entryType: string,
  studentName: string | undefined,
  title: string | undefined,
): void {
  if (entryType === "STUDENT" && !String(studentName ?? "").trim()) {
    throw new ApiError(400, "VALIDATION_ERROR", "Add the student name.");
  }
  if (entryType === "RESULT_CARD" && !String(title ?? "").trim()) {
    throw new ApiError(400, "VALIDATION_ERROR", "Add a title for the result card.");
  }
}

export interface AdminResultScope {
  department: Department;
  cohortId: Types.ObjectId | null;
  batchLabel: string;
}

export async function resolveAdminResultScope(input: {
  department: string;
  cohortId?: string | null;
  batchLabel?: string;
}): Promise<AdminResultScope> {
  if (input.cohortId) {
    if (!isValidObjectId(input.cohortId)) {
      throw new ApiError(400, "VALIDATION_ERROR", "Invalid batch id.");
    }
    const cohort = await CohortModel.findById(input.cohortId).lean();
    if (!cohort) {
      throw new ApiError(404, "COHORT_NOT_FOUND", "That batch could not be found.");
    }
    return {
      department: cohort.department,
      cohortId: cohort._id as Types.ObjectId,
      batchLabel: cohort.batchLabel,
    };
  }
  return {
    department: input.department as Department,
    cohortId: null,
    batchLabel: (input.batchLabel ?? "").trim(),
  };
}
