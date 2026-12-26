import { Router, type Request } from "express";
import { getCloudinaryFolderRoot } from "../config/env.js";
import { adminOf, reorderCollection } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import {
  mediaFolderForSection,
  serializeMediaAsset,
} from "../lib/cms.js";
import {
  createDirectUploadSignature,
  deleteCloudinaryAsset,
  deriveCloudinaryVideoPosterUrl,
  isOwnCloudinaryUrl,
  isOwnCloudinaryVideoUrl,
  uploadImage,
  type StoredImage,
} from "../lib/cloudinary.js";
import { ApiError, assertValidObjectId, parseOrThrow } from "../lib/http.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireCloudinary } from "../middleware/requireCloudinary.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { imageUpload } from "../middleware/upload.js";
import {
  MediaAssetModel,
  type MediaAssetShape,
} from "../models/MediaAsset.js";
import {
  mediaListQuerySchema,
  mediaRegisterVideoSchema,
  mediaReorderSchema,
  mediaSignUploadSchema,
  mediaUpdateSchema,
  mediaUploadMetaSchema,
} from "../validators/cms.validators.js";

export const adminMediaRouter: Router = Router();
adminMediaRouter.use(requireAdmin, requireDatabase);

function asShape(doc: unknown): MediaAssetShape {
  return doc as MediaAssetShape;
}

function uploadedFiles(req: Request): Express.Multer.File[] {
  return Array.isArray(req.files) ? req.files : [];
}

async function findMediaOr404(id: string) {
  assertValidObjectId(id, "media id");
  const doc = await MediaAssetModel.findById(id);
  if (!doc) throw new ApiError(404, "MEDIA_NOT_FOUND", "Media item not found.");
  return doc;
}

async function destroyMany(publicIds: string[]): Promise<void> {
  await Promise.all(publicIds.map((publicId) => deleteCloudinaryAsset(publicId)));
}

/* ----------------------- Direct upload signatures ------------------------ */

adminMediaRouter.post("/sign-upload", requireCloudinary, async (req, res) => {
  const body = parseOrThrow(mediaSignUploadSchema, req.body ?? {});
  const folder = `${getCloudinaryFolderRoot()}/${mediaFolderForSection(body.section)}`;
  const signed = createDirectUploadSignature(folder, body.resourceType);
  res.status(200).json(signed);
});

/* --------------------------- Register video ------------------------------ */

adminMediaRouter.post("/register-video", async (req, res) => {
  const meta = parseOrThrow(mediaRegisterVideoSchema, req.body ?? {});
  if (!isOwnCloudinaryVideoUrl(meta.url)) {
    throw new ApiError(
      400,
      "INVALID_VIDEO_URL",
      "Use an HTTPS Cloudinary video URL from this site's Cloudinary account.",
    );
  }

  const suppliedPoster = (meta.posterUrl ?? "").trim();
  if (suppliedPoster && !isOwnCloudinaryUrl(suppliedPoster)) {
    throw new ApiError(
      400,
      "INVALID_POSTER_URL",
      "posterUrl must be an HTTPS Cloudinary URL from this site's Cloudinary account.",
    );
  }
  const posterUrl =
    suppliedPoster || deriveCloudinaryVideoPosterUrl(meta.url);
  if (!posterUrl) {
    throw new ApiError(
      400,
      "INVALID_VIDEO_URL",
      "Could not derive a poster image from this video URL.",
    );
  }

  let order = meta.order;
  if (order === undefined) {
    const last = await MediaAssetModel.findOne({ section: "banner" })
      .sort({ order: -1 })
      .select("order")
      .lean();
    order = (last?.order ?? -1) + 1;
  }

  const doc = await MediaAssetModel.create({
    section: "banner",
    mediaType: "video",
    title: meta.title ?? "",
    description: "",
    altText: meta.title ?? "",
    url: meta.url,
    publicId: meta.publicId,
    fitMode: meta.fitMode ?? "cover",
    posterUrl,
    mimeType: meta.mimeType,
    sizeBytes: meta.sizeBytes,
    durationSec: meta.durationSec,
    width: meta.width,
    height: meta.height,
    order,
    isActive: true,
  });

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.MEDIA_UPLOADED,
    targetEntity: "MediaAsset",
    targetId: String(doc._id),
    summary: `Uploaded video banner "${doc.title || String(doc._id)}" to banner.`,
  });

  res.status(201).json({
    item: serializeMediaAsset(asShape(doc.toObject()), { admin: true }),
  });
});

/* --------------------------------- List ---------------------------------- */

adminMediaRouter.get("/", async (req, res) => {
  const query = parseOrThrow(mediaListQuerySchema, req.query);
  const filter: Record<string, unknown> = {};
  if (query.section) filter.section = query.section;
  const docs = await MediaAssetModel.find(filter).sort({ order: 1, createdAt: 1 }).lean();
  res.status(200).json({
    items: docs.map((doc) => serializeMediaAsset(asShape(doc), { admin: true })),
  });
});

/* ------------------------- Bulk upload (1 to 12) ------------------------- */

adminMediaRouter.post(
  "/",
  requireCloudinary,
  imageUpload.array("images", 12),
  async (req, res) => {
    const files = uploadedFiles(req);
    if (files.length === 0) throw new ApiError(400, "NO_FILES", "Select at least one image to upload.");
    const meta = parseOrThrow(mediaUploadMetaSchema, req.body ?? {});
    const folder = mediaFolderForSection(meta.section);

    const uploaded: StoredImage[] = [];
    try {
      for (const file of files) uploaded.push(await uploadImage(file, folder));
    } catch (error) {
      await destroyMany(uploaded.map((item) => item.publicId));
      throw error;
    }

    const last = await MediaAssetModel.findOne({ section: meta.section }).sort({ order: -1 }).select("order").lean();
    let nextOrder = (last?.order ?? -1) + 1;
    const created = [];
    try {
      for (const asset of uploaded) {
        const doc = await MediaAssetModel.create({
          section: meta.section,
          mediaType: "image",
          title: meta.title ?? "",
          description: meta.description ?? "",
          altText: meta.altText ?? "",
          url: asset.url,
          publicId: asset.publicId,
          fitMode: meta.fitMode ?? "cover",
          order: nextOrder,
          isActive: meta.isActive ?? true,
        });
        nextOrder += 1;
        created.push(doc);
      }
    } catch (error) {
      if (created.length > 0) {
        await MediaAssetModel.deleteMany({ _id: { $in: created.map((doc) => doc._id) } });
      }
      await destroyMany(uploaded.map((item) => item.publicId));
      throw error;
    }

    const actor = adminOf(res);
    await writeAuditLog({
      actor,
      action: AUDIT.MEDIA_UPLOADED,
      targetEntity: "MediaAsset",
      summary: `Uploaded ${created.length} image(s) to ${meta.section}.`,
    });

    res.status(201).json({
      items: created.map((doc) => serializeMediaAsset(asShape(doc.toObject()), { admin: true })),
    });
  },
);

/* -------------------------------- Reorder -------------------------------- */

adminMediaRouter.patch("/reorder", async (req, res) => {
  const { section, orderedIds } = parseOrThrow(mediaReorderSchema, req.body ?? {});
  await reorderCollection("mediaassets", "order", orderedIds, { section });

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.MEDIA_REORDERED,
    targetEntity: "MediaAsset",
    summary: `Reordered ${orderedIds.length} ${section} media item(s).`,
  });

  const updated = await MediaAssetModel.find({ section }).sort({ order: 1, createdAt: 1 }).lean();
  res.status(200).json({
    items: updated.map((doc) => serializeMediaAsset(asShape(doc), { admin: true })),
  });
});

/* --------------------------- Replace image ------------------------------- */

adminMediaRouter.patch(
  "/:id/replace",
  requireCloudinary,
  imageUpload.single("image"),
  async (req, res) => {
    const id = assertValidObjectId(String(req.params.id ?? ""), "media id");
    const file = req.file;
    if (!file) throw new ApiError(400, "NO_FILE", "Select an image to upload.");

    const doc = await findMediaOr404(id);
    const oldPublicId = doc.publicId;
    const uploaded = await uploadImage(file, mediaFolderForSection(doc.section));

    const altFromBody = typeof req.body?.altText === "string" ? req.body.altText.trim().slice(0, 300) : undefined;
    const update: Record<string, unknown> = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      mediaType: "image",
      posterUrl: null,
      mimeType: null,
      sizeBytes: null,
      durationSec: null,
      width: null,
      height: null,
    };
    if (altFromBody !== undefined) update.altText = altFromBody;
    const previousResourceType = doc.mediaType === "video" ? "video" : "image";

    let updated;
    try {
      updated = await MediaAssetModel.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true });
    } catch (error) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw error;
    }
    if (!updated) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw new ApiError(404, "MEDIA_NOT_FOUND", "Media item not found.");
    }
    if (oldPublicId && oldPublicId !== uploaded.publicId) {
      await deleteCloudinaryAsset(oldPublicId, previousResourceType);
    }

    const actor = adminOf(res);
    await writeAuditLog({
      actor,
      action: AUDIT.MEDIA_REPLACED,
      targetEntity: "MediaAsset",
      targetId: id,
      summary: `Replaced ${doc.section} image "${updated.title || id}" and destroyed the previous Cloudinary asset.`,
    });
    res.status(200).json({ item: serializeMediaAsset(asShape(updated.toObject()), { admin: true }) });
  },
);

/* --------------------------- Metadata update ----------------------------- */

adminMediaRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "media id");
  const update = parseOrThrow(mediaUpdateSchema, req.body ?? {});
  const doc = await MediaAssetModel.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true });
  if (!doc) throw new ApiError(404, "MEDIA_NOT_FOUND", "Media item not found.");

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.MEDIA_UPDATED,
    targetEntity: "MediaAsset",
    targetId: id,
    summary: `Updated ${doc.section} media "${doc.title || id}" (${Object.keys(update).join(", ")}).`,
  });
  res.status(200).json({ item: serializeMediaAsset(asShape(doc.toObject()), { admin: true }) });
});

/* -------------------------------- Delete --------------------------------- */

adminMediaRouter.delete("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "media id");
  const doc = await MediaAssetModel.findByIdAndDelete(id);
  if (!doc) throw new ApiError(404, "MEDIA_NOT_FOUND", "Media item not found.");
  const assetDeleted = await deleteCloudinaryAsset(
    doc.publicId,
    doc.mediaType === "video" ? "video" : "image",
  );

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.MEDIA_DELETED,
    targetEntity: "MediaAsset",
    targetId: id,
    summary: `Deleted ${doc.section} media "${doc.title || id}"${assetDeleted ? " and destroyed its Cloudinary asset" : ""}.`,
  });
  res.status(200).json({ success: true, id, assetDeleted });
});
