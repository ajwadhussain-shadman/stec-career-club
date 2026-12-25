import { Router } from "express";
import { adminOf } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { idOf, toIso } from "../lib/cms.js";
import { notifyResourceAudience } from "../lib/notifications.js";
import { parseDriveUrl } from "../lib/drive.js";
import {
  ApiError,
  assertValidObjectId,
  escapeRegex,
  parseOrThrow,
  parsePagination,
} from "../lib/http.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { CohortModel } from "../models/Cohort.js";
import {
  StudyResourceModel,
  RESOURCE_DEPARTMENTS,
  RESOURCE_KINDS,
  type StudyResourceShape,
} from "../models/StudyResource.js";
import {
  resourceCreateSchema,
  resourceUpdateSchema,
} from "../validators/admin.validators.js";

export const adminResourcesRouter: Router = Router();
adminResourcesRouter.use(requireAdmin, requireDatabase);

export function serializeResource(doc: StudyResourceShape) {
  let links: { embedUrl: string | null; openUrl: string; downloadUrl: string | null } = {
    embedUrl: null,
    openUrl: doc.driveUrl,
    downloadUrl: null,
  };
  try {
    const parsed = parseDriveUrl(doc.driveUrl);
    links = { embedUrl: parsed.embedUrl, openUrl: parsed.openUrl, downloadUrl: parsed.downloadUrl };
  } catch {
    // Stored links are validated on write; fall back to the raw URL.
  }
  return {
    id: idOf(doc),
    kind: doc.kind,
    title: doc.title,
    description: doc.description,
    department: doc.department,
    levelTerm: doc.levelTerm,
    courseCode: doc.courseCode,
    courseTitle: doc.courseTitle,
    examType: doc.examType,
    examYear: doc.examYear,
    batchLabel: doc.batchLabel,
    driveUrl: doc.driveUrl,
    driveType: doc.driveType,
    driveId: doc.driveId,
    resourceKey: doc.resourceKey,
    embedUrl: links.embedUrl,
    openUrl: links.openUrl,
    downloadUrl: links.downloadUrl,
    cohortId: String(doc.cohortId),
    visibility: doc.visibility,
    postedBy: doc.postedBy,
    posterRole: doc.posterRole,
    brokenReportCount: doc.brokenReportCount,
    needsCheck: doc.needsCheck,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

/* ---------------------------------- List ---------------------------------- */

adminResourcesRouter.get("/", async (req, res) => {
  const query = req.query as Record<string, unknown>;
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (typeof query.kind === "string" && query.kind.trim()) {
    const kind = query.kind.trim();
    if (!(RESOURCE_KINDS as readonly string[]).includes(kind)) {
      throw new ApiError(400, "VALIDATION_ERROR", "Invalid resource kind.");
    }
    filter.kind = kind;
  }
  if (typeof query.department === "string" && query.department.trim()) {
    const department = query.department.trim();
    if (!(RESOURCE_DEPARTMENTS as readonly string[]).includes(department)) {
      throw new ApiError(400, "VALIDATION_ERROR", "Invalid department filter.");
    }
    filter.department = department;
  }
  if (typeof query.cohortId === "string" && query.cohortId.trim()) {
    assertValidObjectId(query.cohortId.trim(), "cohortId");
    filter.cohortId = query.cohortId.trim();
  }
  if (typeof query.needsCheck === "string" && query.needsCheck.trim()) {
    filter.needsCheck = query.needsCheck.trim() === "true";
  }
  if (typeof query.search === "string" && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [{ title: regex }, { courseCode: regex }, { courseTitle: regex }];
  }

  const [docs, total] = await Promise.all([
    StudyResourceModel.find(filter)
      .sort({ needsCheck: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    StudyResourceModel.countDocuments(filter),
  ]);

  res.status(200).json({
    items: docs.map((doc) => serializeResource(doc as unknown as StudyResourceShape)),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

/* --------------------------------- Create --------------------------------- */

adminResourcesRouter.post("/", async (req, res) => {
  const parsed = parseOrThrow(resourceCreateSchema, req.body ?? {});
  const cohortExists = await CohortModel.exists({ _id: parsed.cohortId });
  if (!cohortExists) throw new ApiError(404, "COHORT_NOT_FOUND", "Selected cohort not found.");

  const link = parseDriveUrl(parsed.driveUrl);
  const actor = adminOf(res);
  const doc = await StudyResourceModel.create({
    kind: parsed.kind,
    title: parsed.title,
    description: parsed.description,
    department: parsed.department,
    levelTerm: parsed.levelTerm,
    courseCode: parsed.courseCode,
    courseTitle: parsed.courseTitle,
    examType: parsed.kind === "QUESTION" ? parsed.examType ?? null : null,
    examYear: parsed.kind === "QUESTION" ? parsed.examYear ?? null : null,
    batchLabel: parsed.batchLabel,
    driveUrl: link.driveUrl,
    driveType: link.driveType,
    driveId: link.driveId,
    resourceKey: link.resourceKey,
    cohortId: parsed.cohortId,
    visibility: parsed.visibility,
    postedBy: actor.id,
    posterRole: "ADMIN",
    brokenReportCount: 0,
    needsCheck: false,
  });

  await writeAuditLog({
    actor,
    action: AUDIT.RESOURCE_CREATED,
    targetEntity: "StudyResource",
    targetId: String(doc._id),
    targetCohortId: parsed.cohortId,
    summary: `Added ${parsed.kind} "${parsed.title}" (${link.driveType}) for ${parsed.department} ${parsed.levelTerm}.`,
  });
  await notifyResourceAudience(
    { cohortId: doc.cohortId, visibility: doc.visibility, department: doc.department },
    {
      type: "RESOURCE_POSTED",
      title: "New notes or past questions added",
      message: `${parsed.kind === "QUESTION" ? "Past questions" : "Lecture notes"}: ${parsed.title} for ${parsed.levelTerm}.`,
      href: "/portal/resources",
      actorUserId: actor.id,
      cohortId: parsed.cohortId,
      dedupeKey: `resource:${String(doc._id)}`,
    },
    { departmentMatchesAllForCommon: true },
  );

  res.status(201).json({ item: serializeResource(doc.toObject() as unknown as StudyResourceShape) });
});

/* --------------------------------- Update --------------------------------- */

adminResourcesRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "resource id");
  const parsed = parseOrThrow(resourceUpdateSchema, req.body ?? {});
  const existing = await StudyResourceModel.findById(id);
  if (!existing) throw new ApiError(404, "RESOURCE_NOT_FOUND", "Resource not found.");

  const update: Record<string, unknown> = {};
  for (const key of ["kind", "title", "description", "department", "levelTerm", "courseCode", "courseTitle", "examType", "examYear", "batchLabel", "cohortId", "visibility"] as const) {
    const value = parsed[key];
    if (value !== undefined) update[key] = value;
  }

  if (parsed.cohortId !== undefined) {
    assertValidObjectId(parsed.cohortId, "cohortId");
    const cohortExists = await CohortModel.exists({ _id: parsed.cohortId });
    if (!cohortExists) throw new ApiError(404, "COHORT_NOT_FOUND", "Selected cohort not found.");
  }

  if (parsed.driveUrl !== undefined) {
    const link = parseDriveUrl(parsed.driveUrl);
    update.driveUrl = link.driveUrl;
    update.driveType = link.driveType;
    update.driveId = link.driveId;
    update.resourceKey = link.resourceKey;
    // Updating the URL resolves any broken-link flag.
    update.needsCheck = false;
    update.brokenReportCount = 0;
  }

  const actor = adminOf(res);
  const updated = await StudyResourceModel.findByIdAndUpdate(
    id,
    { $set: update },
    { new: true, runValidators: true },
  );
  if (!updated) throw new ApiError(404, "RESOURCE_NOT_FOUND", "Resource not found.");

  await writeAuditLog({
    actor,
    action: AUDIT.RESOURCE_UPDATED,
    targetEntity: "StudyResource",
    targetId: id,
    targetCohortId: String(updated.cohortId),
    summary: `Updated ${updated.kind} "${updated.title}"${parsed.driveUrl !== undefined ? " (Drive URL replaced; needsCheck reset)" : ""}.`,
  });
  if (parsed.driveUrl !== undefined && existing.needsCheck) {
    await notifyResourceAudience(
      { cohortId: updated.cohortId, visibility: updated.visibility, department: updated.department },
      {
        type: "RESOURCE_FIXED",
        title: "Study link updated",
        message: `${updated.kind === "QUESTION" ? "Past questions" : "Lecture notes"}: ${updated.title} was fixed.`,
        href: "/portal/resources",
        actorUserId: actor.id,
        cohortId: String(updated.cohortId),
        dedupeKey: `resource-fixed:${id}:${updated.updatedAt ? new Date(updated.updatedAt).getTime() : Date.now()}`,
      },
      { departmentMatchesAllForCommon: true },
    );
  }

  res.status(200).json({ item: serializeResource(updated.toObject() as unknown as StudyResourceShape) });
});

/* --------------------------------- Delete --------------------------------- */

adminResourcesRouter.delete("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "resource id");
  const deleted = await StudyResourceModel.findByIdAndDelete(id).lean();
  if (!deleted) throw new ApiError(404, "RESOURCE_NOT_FOUND", "Resource not found.");

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.RESOURCE_DELETED,
    targetEntity: "StudyResource",
    targetId: id,
    targetCohortId: String(deleted.cohortId),
    summary: `Deleted ${deleted.kind} "${deleted.title}" (Drive link only; no file storage).`,
  });
  res.status(200).json({ success: true, id });
});
