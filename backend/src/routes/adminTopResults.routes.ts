import { Router, type Request } from "express";
import { Types } from "mongoose";
import { adminOf, reorderCollection } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { deleteCloudinaryAsset, uploadImage } from "../lib/cloudinary.js";
import { ApiError, assertValidObjectId, parseOrThrow } from "../lib/http.js";
import {
  assertTopResultEntryFields,
  resolveAdminResultScope,
  serializeTopResult,
  type AdminResultScope,
} from "../lib/topResults.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireCloudinary } from "../middleware/requireCloudinary.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { imageUpload } from "../middleware/upload.js";
import { notifyDepartmentApprovedMembers } from "../lib/notifications.js";
import { TopResultModel, type TopResultShape } from "../models/TopResult.js";
import { reorderSchema } from "../validators/admin.validators.js";
import {
  topResultAdminCreateSchema,
  topResultAdminUpdateSchema,
} from "../validators/topResults.validators.js";

export const adminTopResultsRouter: Router = Router();
adminTopResultsRouter.use(requireAdmin, requireDatabase);

type WithId<T> = T & { _id: Types.ObjectId };

function requireFile(req: Request): Express.Multer.File {
  if (!req.file) throw new ApiError(400, "NO_FILE", "Select an image to upload.");
  return req.file;
}

function altFromBody(req: Request, fallback = ""): string {
  return typeof req.body?.altText === "string"
    ? req.body.altText.trim().slice(0, 300)
    : fallback;
}

function labelOf(doc: Pick<TopResultShape, "entryType" | "studentName" | "title">): string {
  return doc.entryType === "STUDENT" ? doc.studentName : doc.title;
}

adminTopResultsRouter.get("/", async (_req, res) => {
  const docs = await TopResultModel.find({})
    .sort({ displayOrder: 1, createdAt: -1 })
    .lean();
  res.status(200).json({
    items: docs.map((doc) =>
      serializeTopResult(doc as unknown as WithId<TopResultShape>, { admin: true }),
    ),
  });
});

adminTopResultsRouter.post("/", async (req, res) => {
  const parsed = parseOrThrow(topResultAdminCreateSchema, req.body ?? {});
  assertTopResultEntryFields(parsed.entryType, parsed.studentName, parsed.title);
  const scope = await resolveAdminResultScope({
    department: parsed.department,
    cohortId: parsed.cohortId ?? null,
    batchLabel: parsed.batchLabel,
  });

  let displayOrder = parsed.displayOrder;
  if (displayOrder === undefined) {
    const last = await TopResultModel.findOne()
      .sort({ displayOrder: -1 })
      .select("displayOrder")
      .lean();
    displayOrder = (last?.displayOrder ?? -1) + 1;
  }

  const actor = adminOf(res);
  const doc = await TopResultModel.create({
    entryType: parsed.entryType,
    studentName: parsed.studentName,
    title: parsed.title,
    department: scope.department,
    cohortId: scope.cohortId,
    batchLabel: scope.batchLabel,
    levelTerm: parsed.levelTerm,
    rankLabel: parsed.rankLabel,
    gpa: parsed.gpa,
    note: parsed.note,
    photo: null,
    visibility: parsed.visibility,
    isActive: parsed.isActive,
    displayOrder,
    postedBy: new Types.ObjectId(actor.id),
    postedByRole: "ADMIN",
  });

  await writeAuditLog({
    actor,
    action: AUDIT.TOP_RESULT_CREATED,
    targetEntity: "TopResult",
    targetId: String(doc._id),
    targetCohortId: scope.cohortId ? String(scope.cohortId) : null,
    summary: `Created top result "${labelOf(parsed)}" for ${scope.department} ${scope.batchLabel || "(department wide)"} (${parsed.visibility}).`,
  });
  if (doc.isActive) {
    await notifyDepartmentApprovedMembers(scope.department, {
      type: "TOP_RESULT_POSTED",
      title: "New top result posted",
      message: `${labelOf(doc)} — ${doc.levelTerm} for ${scope.department} ${scope.batchLabel || ""}.`.replace(/\s+/g, " ").trim(),
      href: "/academics",
      actorUserId: actor.id,
      cohortId: scope.cohortId ? String(scope.cohortId) : null,
      dedupeKey: `top-result:${String(doc._id)}`,
    });
  }

  res.status(201).json({
    item: serializeTopResult(doc.toObject() as unknown as WithId<TopResultShape>, { admin: true }),
  });
});

adminTopResultsRouter.patch("/reorder", async (req, res) => {
  const { orderedIds } = parseOrThrow(reorderSchema, req.body ?? {});
  await reorderCollection("topresults", "displayOrder", orderedIds);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.TOP_RESULT_REORDERED,
    targetEntity: "TopResult",
    summary: `Reordered ${orderedIds.length} top result entries.`,
  });
  const docs = await TopResultModel.find({})
    .sort({ displayOrder: 1, createdAt: -1 })
    .lean();
  res.status(200).json({
    items: docs.map((doc) =>
      serializeTopResult(doc as unknown as WithId<TopResultShape>, { admin: true }),
    ),
  });
});

adminTopResultsRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "result id");
  const parsed = parseOrThrow(topResultAdminUpdateSchema, req.body ?? {});
  const existing = await TopResultModel.findById(id);
  if (!existing) throw new ApiError(404, "TOP_RESULT_NOT_FOUND", "That top result could not be found.");

  let scope: AdminResultScope = {
    department: existing.department,
    cohortId: existing.cohortId,
    batchLabel: existing.batchLabel,
  };
  if (parsed.cohortId !== undefined) {
    if (parsed.cohortId) {
      scope = await resolveAdminResultScope({
        department: parsed.department ?? existing.department,
        cohortId: parsed.cohortId,
        batchLabel: parsed.batchLabel ?? existing.batchLabel,
      });
    } else {
      scope = {
        department: parsed.department ?? existing.department,
        cohortId: null,
        batchLabel: parsed.batchLabel !== undefined ? parsed.batchLabel.trim() : existing.batchLabel,
      };
    }
  } else if (!existing.cohortId) {
    scope = {
      department: parsed.department ?? existing.department,
      cohortId: null,
      batchLabel: parsed.batchLabel !== undefined ? parsed.batchLabel.trim() : existing.batchLabel,
    };
  } else if (
    (parsed.department !== undefined && parsed.department !== existing.department) ||
    (parsed.batchLabel !== undefined && parsed.batchLabel !== existing.batchLabel)
  ) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "Choose a batch to update this result's department and batch.",
    );
  }

  const entryType = parsed.entryType ?? existing.entryType;
  const studentName = parsed.studentName ?? existing.studentName;
  const title = parsed.title ?? existing.title;
  assertTopResultEntryFields(entryType, studentName, title);

  const update: Record<string, unknown> = {
    department: scope.department,
    cohortId: scope.cohortId,
    batchLabel: scope.batchLabel,
  };
  if (parsed.entryType !== undefined) update.entryType = parsed.entryType;
  if (parsed.studentName !== undefined) update.studentName = parsed.studentName;
  if (parsed.title !== undefined) update.title = parsed.title;
  if (parsed.levelTerm !== undefined) update.levelTerm = parsed.levelTerm;
  if (parsed.rankLabel !== undefined) update.rankLabel = parsed.rankLabel;
  if (parsed.gpa !== undefined) update.gpa = parsed.gpa;
  if (parsed.note !== undefined) update.note = parsed.note;
  if (parsed.visibility !== undefined) update.visibility = parsed.visibility;
  if (parsed.isActive !== undefined) update.isActive = parsed.isActive;
  if (parsed.displayOrder !== undefined) update.displayOrder = parsed.displayOrder;

  const updated = await TopResultModel.findByIdAndUpdate(
    id,
    { $set: update },
    { new: true, runValidators: true },
  );
  if (!updated) throw new ApiError(404, "TOP_RESULT_NOT_FOUND", "That top result could not be found.");

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.TOP_RESULT_UPDATED,
    targetEntity: "TopResult",
    targetId: id,
    targetCohortId: scope.cohortId ? String(scope.cohortId) : null,
    summary: `Updated top result "${labelOf(updated)}" for ${scope.department} ${scope.batchLabel || "(department wide)"}.`,
  });
  if (updated.isActive && !existing.isActive) {
    await notifyDepartmentApprovedMembers(scope.department, {
      type: "TOP_RESULT_POSTED",
      title: "New top result posted",
      message: `${labelOf(updated)} — ${updated.levelTerm} for ${scope.department} ${scope.batchLabel || ""}.`.replace(/\s+/g, " ").trim(),
      href: "/academics",
      actorUserId: actor.id,
      cohortId: scope.cohortId ? String(scope.cohortId) : null,
      dedupeKey: `top-result:${id}:${Date.now()}`,
    });
  }

  res.status(200).json({
    item: serializeTopResult(updated.toObject() as unknown as WithId<TopResultShape>, { admin: true }),
  });
});

adminTopResultsRouter.delete("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "result id");
  const doc = await TopResultModel.findByIdAndDelete(id);
  if (!doc) throw new ApiError(404, "TOP_RESULT_NOT_FOUND", "That top result could not be found.");
  if (doc.photo?.publicId) await deleteCloudinaryAsset(doc.photo.publicId);

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.TOP_RESULT_DELETED,
    targetEntity: "TopResult",
    targetId: id,
    targetCohortId: doc.cohortId ? String(doc.cohortId) : null,
    summary: `Deleted top result "${labelOf(doc)}" for ${doc.department} ${doc.batchLabel || "(department wide)"}.`,
  });

  res.status(200).json({ success: true, id });
});

adminTopResultsRouter.post(
  "/:id/photo",
  requireCloudinary,
  imageUpload.single("image"),
  async (req, res) => {
    const id = assertValidObjectId(String(req.params.id ?? ""), "result id");
    const file = requireFile(req);
    const existing = await TopResultModel.findById(id);
    if (!existing) throw new ApiError(404, "TOP_RESULT_NOT_FOUND", "That top result could not be found.");

    const uploaded = await uploadImage(file, "results");
    const photo = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText: altFromBody(req, existing.photo?.altText || labelOf(existing)),
    };
    const oldPublicId = existing.photo?.publicId;
    let updated;
    try {
      updated = await TopResultModel.findByIdAndUpdate(
        id,
        { $set: { photo } },
        { new: true, runValidators: true },
      );
    } catch (error) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw error;
    }
    if (!updated) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw new ApiError(404, "TOP_RESULT_NOT_FOUND", "That top result could not be found.");
    }
    if (oldPublicId && oldPublicId !== uploaded.publicId) {
      await deleteCloudinaryAsset(oldPublicId);
    }

    const actor = adminOf(res);
    await writeAuditLog({
      actor,
      action: AUDIT.TOP_RESULT_UPDATED,
      targetEntity: "TopResult",
      targetId: id,
      targetCohortId: updated.cohortId ? String(updated.cohortId) : null,
      summary: `Updated photo or result card for "${labelOf(updated)}".`,
    });
    res.status(200).json({
      item: serializeTopResult(updated.toObject() as unknown as WithId<TopResultShape>, { admin: true }),
    });
  },
);

adminTopResultsRouter.delete("/:id/photo", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "result id");
  const existing = await TopResultModel.findById(id);
  if (!existing) throw new ApiError(404, "TOP_RESULT_NOT_FOUND", "That top result could not be found.");
  const oldPublicId = existing.photo?.publicId ?? null;
  const updated = await TopResultModel.findByIdAndUpdate(
    id,
    { $set: { photo: null } },
    { new: true },
  );
  if (!updated) throw new ApiError(404, "TOP_RESULT_NOT_FOUND", "That top result could not be found.");
  if (oldPublicId) await deleteCloudinaryAsset(oldPublicId);

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.TOP_RESULT_UPDATED,
    targetEntity: "TopResult",
    targetId: id,
    targetCohortId: updated.cohortId ? String(updated.cohortId) : null,
    summary: `Removed photo or result card for "${labelOf(updated)}".`,
  });
  res.status(200).json({
    item: serializeTopResult(updated.toObject() as unknown as WithId<TopResultShape>, { admin: true }),
  });
});
