import { Router, type Request } from "express";
import { adminOf, reorderCollection } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import {
  deleteCloudinaryAsset,
  uploadImage,
  type StoredImage,
} from "../lib/cloudinary.js";
import {
  eventFolderForType,
  generateUniqueSlug,
  serializeCampusEventAdmin,
} from "../lib/cms.js";
import {
  ApiError,
  assertValidObjectId,
  isValidObjectId,
  parseOrThrow,
} from "../lib/http.js";
import { sanitizeMarkdown } from "../lib/sanitize.js";
import {
 notifyAllApprovedMembers,
 notifyUsers,
} from "../lib/notifications.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireCloudinary } from "../middleware/requireCloudinary.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { imageUpload } from "../middleware/upload.js";
import { CampusEventModel, type CampusEventShape } from "../models/Event.js";
import {
  eventCreateSchema,
  eventFeatureSchema,
  eventReviewSchema,
  eventUpdateSchema,
  galleryReorderSchema,
  galleryUpdateSchema,
  reorderSchema,
} from "../validators/admin.validators.js";

export const adminEventsRouter: Router = Router();
adminEventsRouter.use(requireAdmin, requireDatabase);

function asEvent(doc: unknown): CampusEventShape {
  return doc as CampusEventShape;
}

function uploadedFiles(req: Request): Express.Multer.File[] {
  return Array.isArray(req.files) ? req.files : [];
}

function requireFile(req: Request): Express.Multer.File {
  if (!req.file) throw new ApiError(400, "NO_FILE", "Select an image to upload.");
  return req.file;
}

async function findEventOr404(id: string) {
  assertValidObjectId(id, "event id");
  const doc = await CampusEventModel.findById(id);
  if (!doc) throw new ApiError(404, "EVENT_NOT_FOUND", "Event or programme not found.");
  return doc;
}

async function unfeatureOthers(exceptId: unknown): Promise<void> {
  await CampusEventModel.updateMany(
    { _id: { $ne: exceptId }, isFeaturedOnHome: true },
    { $set: { isFeaturedOnHome: false } },
  );
}

async function destroyMany(publicIds: string[]): Promise<void> {
  await Promise.all(publicIds.map((publicId) => deleteCloudinaryAsset(publicId)));
}

function validateSchedule(input: {
  date: string;
  endDate?: string | null;
  startTime?: string;
  endTime?: string | null;
}): void {
  if (input.endDate && input.endDate < input.date) {
    throw new ApiError(400, "INVALID_DATE_RANGE", "endDate must be on or after date.");
  }
  if (input.endTime && !input.startTime) {
    throw new ApiError(400, "INVALID_TIME_RANGE", "startTime is required when endTime is set.");
  }
  if (
    input.startTime &&
    input.endTime &&
    (!input.endDate || input.endDate === input.date) &&
    input.endTime <= input.startTime
  ) {
    throw new ApiError(400, "INVALID_TIME_RANGE", "endTime must be after startTime.");
  }
}

async function notifyPublishedEvent(
  doc: Pick<CampusEventShape, "title" | "slug" | "date" | "venue" | "status" | "visibility"> & { _id?: unknown },
  actorUserId: string,
): Promise<void> {
  if (doc.status !== "PUBLISHED") return;
  if (doc.visibility !== "PUBLIC" && doc.visibility !== "STUDENTS_ONLY") return;
  await notifyAllApprovedMembers({
    type: "EVENT_PUBLISHED",
    title: `New club event: ${doc.title}`,
    message: `${doc.date}${doc.venue ? ` — ${doc.venue}` : ""}`,
    href: `/events/${doc.slug}`,
    actorUserId,
    dedupeKey: `event-published:${String(doc._id ?? doc.slug)}`,
  });
}

/* --------------------------------- List ---------------------------------- */

adminEventsRouter.get("/", async (req, res) => {
  const filter: Record<string, unknown> = {};
  const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
  const type = typeof req.query.type === "string" ? req.query.type.trim() : "";
  if (status) filter.status = status;
  if (type) filter.type = type;

  const docs = await CampusEventModel.find(filter)
    .sort({ order: 1, date: 1, startTime: 1 })
    .lean();
  res.status(200).json({
    items: docs.map((doc) => serializeCampusEventAdmin(asEvent(doc))),
  });
});

/* -------------------------------- Create --------------------------------- */

adminEventsRouter.post("/", async (req, res) => {
  const parsed = parseOrThrow(eventCreateSchema, req.body ?? {});
  const startTime = parsed.startTime ?? "";
  const endTime = parsed.endTime && parsed.endTime !== "" ? parsed.endTime : null;
  validateSchedule({
    date: parsed.date,
    endDate: parsed.endDate ?? null,
    startTime,
    endTime,
  });

  let slug: string;
  if (parsed.slug) {
    if (await CampusEventModel.exists({ slug: parsed.slug })) {
      throw new ApiError(409, "SLUG_TAKEN", "An event or programme with this slug already exists.");
    }
    slug = parsed.slug;
  } else {
    slug = await generateUniqueSlug(parsed.title, async (candidate) =>
      Boolean(await CampusEventModel.exists({ slug: candidate })),
    );
  }

  let order = parsed.order;
  if (order === undefined) {
    const last = await CampusEventModel.findOne().sort({ order: -1 }).select("order").lean();
    order = (last?.order ?? -1) + 1;
  }

  const actor = adminOf(res);
  const doc = await CampusEventModel.create({
    title: parsed.title,
    slug,
    type: parsed.type,
    category: parsed.category,
    status: parsed.status,
    visibility: parsed.visibility,
    date: parsed.date,
    endDate: parsed.endDate ?? null,
    startTime,
    endTime,
    venue: parsed.venue,
    shortSummary: parsed.shortSummary,
    description: sanitizeMarkdown(parsed.description),
    speakerName: parsed.speakerName,
    speakerBio: sanitizeMarkdown(parsed.speakerBio),
    collaborators: parsed.collaborators,
    registrationUrl: parsed.registrationUrl,
    registrationDeadline: parsed.registrationDeadline ? new Date(parsed.registrationDeadline) : null,
    coverImage: null,
    gallery: [],
    order,
    isFeaturedOnHome: parsed.isFeaturedOnHome,
    featuredBadge: parsed.featuredBadge,
    submittedBy: null,
    approvedBy: parsed.status === "PUBLISHED" ? actor.id : null,
  });

  if (parsed.isFeaturedOnHome) await unfeatureOthers(doc._id);

  await writeAuditLog({
    actor,
    action: AUDIT.EVENT_CREATED,
    targetEntity: "CampusEvent",
    targetId: String(doc._id),
    summary: `Created ${parsed.type} "${parsed.title}" (${parsed.status}/${parsed.visibility}) on ${parsed.date}.`,
  });
  await notifyPublishedEvent(doc.toObject() as unknown as CampusEventShape, actor.id);

  res.status(201).json({ item: serializeCampusEventAdmin(asEvent(doc.toObject())) });
});

/* -------------------------------- Reorder -------------------------------- */

adminEventsRouter.patch("/reorder", async (req, res) => {
  const { orderedIds } = parseOrThrow(reorderSchema, req.body ?? {});
  await reorderCollection("campusevents", "order", orderedIds);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.EVENT_REORDERED,
    targetEntity: "CampusEvent",
    summary: `Reordered ${orderedIds.length} events/programmes.`,
  });
  const docs = await CampusEventModel.find({}).sort({ order: 1, date: 1 }).lean();
  res.status(200).json({
    items: docs.map((doc) => serializeCampusEventAdmin(asEvent(doc))),
  });
});

/* --------------------------- CR proposal review --------------------------- */

adminEventsRouter.patch("/:id/review", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "event id");
  const parsed = parseOrThrow(eventReviewSchema, req.body ?? {});
  const doc = await findEventOr404(id);
  if (doc.status !== "PENDING_ADMIN") {
    throw new ApiError(400, "INVALID_REVIEW_STATE", "Only PENDING_ADMIN proposals can be reviewed.");
  }
  const actor = adminOf(res);
  const nextStatus = parsed.decision === "approve" ? "PUBLISHED" : "ARCHIVED";
  const updated = await CampusEventModel.findByIdAndUpdate(
    id,
    { $set: { status: nextStatus, approvedBy: actor.id } },
    { new: true, runValidators: true },
  );
  if (!updated) throw new ApiError(404, "EVENT_NOT_FOUND", "Event or programme not found.");
  await writeAuditLog({
    actor,
    action: AUDIT.EVENT_REVIEWED,
    targetEntity: "CampusEvent",
    targetId: id,
    summary: `${parsed.decision === "approve" ? "Approved" : "Rejected"} CR proposal "${updated.title}"${parsed.note ? ` (${parsed.note})` : ""}.`,
  });
  if (updated.submittedBy) {
    await notifyUsers({
      recipientUserIds: [updated.submittedBy],
      type: "EVENT_IDEA_REVIEWED",
      title: parsed.decision === "approve" ? "Your event idea is now live" : "Event idea updated",
      message:
        parsed.decision === "approve"
          ? `"${updated.title}" was approved and published.`
          : `"${updated.title}" was not approved.${parsed.note?.trim() ? ` Note: ${parsed.note.trim()}` : ""}`,
      href: "/cr/events",
      actorUserId: actor.id,
    });
  }
  await notifyPublishedEvent(updated.toObject() as unknown as CampusEventShape, actor.id);
  res.status(200).json({ item: serializeCampusEventAdmin(asEvent(updated.toObject())) });
});

/* ------------------------------ Spotlight -------------------------------- */

adminEventsRouter.patch("/:id/feature", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "event id");
  const parsed = parseOrThrow(eventFeatureSchema, req.body ?? {});
  const existing = await findEventOr404(id);
  if (parsed.isFeaturedOnHome) await unfeatureOthers(existing._id);

  const update: Record<string, unknown> = { isFeaturedOnHome: parsed.isFeaturedOnHome };
  if (parsed.featuredBadge !== undefined) update.featuredBadge = parsed.featuredBadge;
  const doc = await CampusEventModel.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true });
  if (!doc) throw new ApiError(404, "EVENT_NOT_FOUND", "Event or programme not found.");

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.EVENT_FEATURED,
    targetEntity: "CampusEvent",
    targetId: id,
    summary: `${parsed.isFeaturedOnHome ? "Highlighted" : "Un-highlighted"} "${doc.title}" on the homepage.`,
  });
  res.status(200).json({ item: serializeCampusEventAdmin(asEvent(doc.toObject())) });
});

/* --------------------------------- Update -------------------------------- */

adminEventsRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "event id");
  const parsed = parseOrThrow(eventUpdateSchema, req.body ?? {});
  const existing = await findEventOr404(id);

  const update: Record<string, unknown> = {};
  for (const key of ["title", "type", "category", "status", "visibility", "venue", "shortSummary", "speakerName", "collaborators", "registrationUrl", "order", "isFeaturedOnHome", "featuredBadge"] as const) {
    const value = parsed[key];
    if (value !== undefined) update[key] = value;
  }
  if (parsed.description !== undefined) update.description = sanitizeMarkdown(parsed.description);
  if (parsed.speakerBio !== undefined) update.speakerBio = sanitizeMarkdown(parsed.speakerBio);
  if (parsed.registrationDeadline !== undefined) {
    update.registrationDeadline = parsed.registrationDeadline === null ? null : new Date(parsed.registrationDeadline);
  }

  if (parsed.slug !== undefined && parsed.slug !== existing.slug) {
    const taken = await CampusEventModel.exists({ slug: parsed.slug, _id: { $ne: id } });
    if (taken) throw new ApiError(409, "SLUG_TAKEN", "An event or programme with this slug already exists.");
    update.slug = parsed.slug;
  }

  const finalDate = parsed.date ?? existing.date;
  const finalEndDate = parsed.endDate !== undefined ? parsed.endDate : existing.endDate;
  const finalStartTime = parsed.startTime !== undefined ? parsed.startTime : existing.startTime;
  const finalEndTime = parsed.endTime !== undefined ? parsed.endTime : existing.endTime;
  validateSchedule({
    date: finalDate,
    endDate: finalEndDate,
    startTime: finalStartTime,
    endTime: finalEndTime && finalEndTime !== "" ? finalEndTime : null,
  });
  if (parsed.date !== undefined) update.date = parsed.date;
  if (parsed.endDate !== undefined) update.endDate = parsed.endDate;
  if (parsed.startTime !== undefined) update.startTime = parsed.startTime;
  if (parsed.endTime !== undefined) update.endTime = parsed.endTime === "" ? null : parsed.endTime;

  if (parsed.status === "PUBLISHED" && existing.status !== "PUBLISHED") {
    update.approvedBy = adminOf(res).id;
  }
  if (parsed.isFeaturedOnHome === true) await unfeatureOthers(id);

  const doc = await CampusEventModel.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true });
  if (!doc) throw new ApiError(404, "EVENT_NOT_FOUND", "Event or programme not found.");

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.EVENT_UPDATED,
    targetEntity: "CampusEvent",
    targetId: id,
    summary: `Updated "${doc.title}" (${Object.keys(update).join(", ") || "no changes"}).`,
  });
  if (parsed.status === "PUBLISHED" && existing.status !== "PUBLISHED") {
    await notifyPublishedEvent(doc.toObject() as unknown as CampusEventShape, actor.id);
  }
  res.status(200).json({ item: serializeCampusEventAdmin(asEvent(doc.toObject())) });
});

/* --------------------------------- Delete -------------------------------- */

adminEventsRouter.delete("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "event id");
  const doc = await findEventOr404(id);
  const publicIds: string[] = [];
  if (doc.coverImage?.publicId) publicIds.push(doc.coverImage.publicId);
  for (const item of doc.gallery ?? []) if (item.publicId) publicIds.push(item.publicId);

  await doc.deleteOne();
  const cleanup = await Promise.all(publicIds.map((publicId) => deleteCloudinaryAsset(publicId)));

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.EVENT_DELETED,
    targetEntity: "CampusEvent",
    targetId: id,
    summary: `Deleted "${doc.title}" and cleaned up ${cleanup.filter(Boolean).length}/${publicIds.length} Cloudinary assets.`,
  });
  res.status(200).json({ success: true, id });
});

/* ----------------------------- Cover image ------------------------------- */

adminEventsRouter.post(
  "/:id/cover",
  requireCloudinary,
  imageUpload.single("image"),
  async (req, res) => {
    const id = assertValidObjectId(String(req.params.id ?? ""), "event id");
    const file = requireFile(req);
    const doc = await findEventOr404(id);
    const uploaded = await uploadImage(file, eventFolderForType(doc.type));

    const altFromBody = typeof req.body?.altText === "string" ? req.body.altText.trim().slice(0, 300) : undefined;
    const coverImage = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText: altFromBody ?? doc.coverImage?.altText ?? doc.title,
    };
    const oldPublicId = doc.coverImage?.publicId;

    let updated;
    try {
      updated = await CampusEventModel.findByIdAndUpdate(id, { $set: { coverImage } }, { new: true, runValidators: true });
    } catch (error) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw error;
    }
    if (!updated) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw new ApiError(404, "EVENT_NOT_FOUND", "Event or programme not found.");
    }
    if (oldPublicId && oldPublicId !== uploaded.publicId) await deleteCloudinaryAsset(oldPublicId);

    const actor = adminOf(res);
    await writeAuditLog({
      actor,
      action: AUDIT.EVENT_UPDATED,
      targetEntity: "CampusEvent",
      targetId: id,
      summary: `Updated cover image for "${updated.title}".`,
    });
    res.status(200).json({ item: serializeCampusEventAdmin(asEvent(updated.toObject())) });
  },
);

adminEventsRouter.delete("/:id/cover", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "event id");
  const doc = await findEventOr404(id);
  const oldPublicId = doc.coverImage?.publicId;
  const updated = await CampusEventModel.findByIdAndUpdate(id, { $set: { coverImage: null } }, { new: true });
  if (!updated) throw new ApiError(404, "EVENT_NOT_FOUND", "Event or programme not found.");
  if (oldPublicId) await deleteCloudinaryAsset(oldPublicId);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.EVENT_UPDATED,
    targetEntity: "CampusEvent",
    targetId: id,
    summary: `Removed cover image for "${updated.title}".`,
  });
  res.status(200).json({ item: serializeCampusEventAdmin(asEvent(updated.toObject())) });
});

/* ----------------------------- Gallery photos ---------------------------- */

adminEventsRouter.post(
  "/:id/gallery",
  requireCloudinary,
  imageUpload.array("images", 12),
  async (req, res) => {
    const id = assertValidObjectId(String(req.params.id ?? ""), "event id");
    const files = uploadedFiles(req);
    if (files.length === 0) throw new ApiError(400, "NO_FILES", "Select at least one image to upload.");
    const doc = await findEventOr404(id);
    const folder = eventFolderForType(doc.type);

    const uploaded: StoredImage[] = [];
    try {
      for (const file of files) uploaded.push(await uploadImage(file, folder));
    } catch (error) {
      await destroyMany(uploaded.map((item) => item.publicId));
      throw error;
    }

    let nextOrder = doc.gallery.reduce((max, item) => Math.max(max, item.order), -1) + 1;
    for (const asset of uploaded) {
      doc.gallery.push({ url: asset.url, publicId: asset.publicId, caption: "", altText: "", order: nextOrder });
      nextOrder += 1;
    }
    try {
      await doc.save();
    } catch (error) {
      await destroyMany(uploaded.map((item) => item.publicId));
      throw error;
    }

    const actor = adminOf(res);
    await writeAuditLog({
      actor,
      action: AUDIT.EVENT_UPDATED,
      targetEntity: "CampusEvent",
      targetId: id,
      summary: `Uploaded ${uploaded.length} gallery photo(s) for "${doc.title}".`,
    });
    res.status(201).json({ item: serializeCampusEventAdmin(asEvent(doc.toObject())) });
  },
);

adminEventsRouter.patch("/:id/gallery/reorder", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "event id");
  const { orderedGalleryIds } = parseOrThrow(galleryReorderSchema, req.body ?? {});
  const doc = await findEventOr404(id);

  const existingIds = doc.gallery.map((item) => String(item._id));
  const existingSet = new Set(existingIds);
  const uniqueOrdered = new Set(orderedGalleryIds);
  if (
    orderedGalleryIds.length !== existingIds.length ||
    uniqueOrdered.size !== orderedGalleryIds.length ||
    orderedGalleryIds.some((galleryId) => !existingSet.has(galleryId))
  ) {
    throw new ApiError(400, "REORDER_MISMATCH", "orderedGalleryIds must contain every gallery photo id exactly once.");
  }

  const orderById = new Map(orderedGalleryIds.map((galleryId, index) => [galleryId, index]));
  for (const item of doc.gallery) item.order = orderById.get(String(item._id)) ?? item.order;
  await doc.save();

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.EVENT_UPDATED,
    targetEntity: "CampusEvent",
    targetId: id,
    summary: `Reordered gallery photos for "${doc.title}".`,
  });
  res.status(200).json({ item: serializeCampusEventAdmin(asEvent(doc.toObject())) });
});

adminEventsRouter.patch("/:id/gallery/:imageId", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "event id");
  const imageId = assertValidObjectId(String(req.params.imageId ?? ""), "gallery photo id");
  const parsed = parseOrThrow(galleryUpdateSchema, req.body ?? {});
  const doc = await findEventOr404(id);
  const item = doc.gallery.find((entry) => String(entry._id) === imageId);
  if (!item) throw new ApiError(404, "GALLERY_ITEM_NOT_FOUND", "Gallery photo not found.");
  if (parsed.caption !== undefined) item.caption = parsed.caption;
  if (parsed.altText !== undefined) item.altText = parsed.altText;
  await doc.save();
  res.status(200).json({ item: serializeCampusEventAdmin(asEvent(doc.toObject())) });
});

adminEventsRouter.delete("/:id/gallery/:imageId", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "event id");
  const imageId = assertValidObjectId(String(req.params.imageId ?? ""), "gallery photo id");
  const doc = await findEventOr404(id);
  const item = doc.gallery.find((entry) => String(entry._id) === imageId);
  if (!item) throw new ApiError(404, "GALLERY_ITEM_NOT_FOUND", "Gallery photo not found.");
  const publicId = item.publicId;

  doc.gallery = doc.gallery.filter((entry) => String(entry._id) !== imageId);
  doc.gallery
    .sort((a, b) => a.order - b.order)
    .forEach((entry, index) => {
      entry.order = index;
    });
  await doc.save();
  await deleteCloudinaryAsset(publicId);

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.EVENT_UPDATED,
    targetEntity: "CampusEvent",
    targetId: id,
    summary: `Deleted a gallery photo from "${doc.title}".`,
  });
  res.status(200).json({ item: serializeCampusEventAdmin(asEvent(doc.toObject())) });
});

/** Guards against accidental unused-import regressions. */
export const _eventGuards = { isValidObjectId };
