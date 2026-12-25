import { Router, type Request } from "express";
import { Types } from "mongoose";
import { adminOf, reorderCollection } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { deleteCloudinaryAsset, uploadImage } from "../lib/cloudinary.js";
import {
  generateUniqueSlug,
  serializeAnnouncement,
  serializeBlogPost,
  serializeLeader,
  serializePartner,
} from "../lib/cms.js";
import { ApiError, assertValidObjectId, parseOrThrow } from "../lib/http.js";
import { mongoDb } from "../lib/mongo.js";
import { sanitizeMarkdown } from "../lib/sanitize.js";
import { notifyAnnouncementAudience } from "../lib/notifications.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireCloudinary } from "../middleware/requireCloudinary.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { imageUpload } from "../middleware/upload.js";
import { AnnouncementModel, type AnnouncementShape } from "../models/Announcement.js";
import { BlogPostModel, type BlogPostShape } from "../models/BlogPost.js";
import {
  CommitteeMemberModel,
  type CommitteeMemberShape,
} from "../models/CommitteeMember.js";
import { CohortModel } from "../models/Cohort.js";
import { PartnerOrgModel, type PartnerOrgShape } from "../models/PartnerOrg.js";
import {
  announcementCreateSchema,
  announcementUpdateSchema,
  blogCreateSchema,
  blogUpdateSchema,
  leaderCreateSchema,
  leaderUpdateSchema,
  partnerCreateSchema,
  partnerUpdateSchema,
  reorderSchema,
} from "../validators/admin.validators.js";

function requireFile(req: Request): Express.Multer.File {
  if (!req.file) throw new ApiError(400, "NO_FILE", "Select an image to upload.");
  return req.file;
}

function altFromBody(req: Request, fallback = ""): string {
  return typeof req.body?.altText === "string"
    ? req.body.altText.trim().slice(0, 300)
    : fallback;
}

/* -------------------------------------------------------------------------- */
/*                                 Leadership                                 */
/* -------------------------------------------------------------------------- */

export const adminLeadershipRouter: Router = Router();
adminLeadershipRouter.use(requireAdmin, requireDatabase);

adminLeadershipRouter.get("/", async (_req, res) => {
  const docs = await CommitteeMemberModel.find({})
    .sort({ displayOrder: 1, createdAt: 1 })
    .lean();
  res.status(200).json({
    items: docs.map((doc) => serializeLeader(doc as unknown as CommitteeMemberShape, { admin: true })),
  });
});

adminLeadershipRouter.post("/", async (req, res) => {
  const parsed = parseOrThrow(leaderCreateSchema, req.body ?? {});
  let displayOrder = parsed.displayOrder;
  if (displayOrder === undefined) {
    const last = await CommitteeMemberModel.findOne().sort({ displayOrder: -1 }).select("displayOrder").lean();
    displayOrder = (last?.displayOrder ?? -1) + 1;
  }
  const doc = await CommitteeMemberModel.create({
    ...parsed,
    displayOrder,
    photo: parsed.photo ?? null,
    cardImage: parsed.cardImage ?? null,
  });
  const actor = adminOf(res);
  const roleInClub = parsed.group.trim() || "Club Team";
  await writeAuditLog({
    actor,
    action: AUDIT.LEADERSHIP_CREATED,
    targetEntity: "CommitteeMember",
    targetId: String(doc._id),
    summary: `Added ${roleInClub} member ${parsed.name} (${parsed.roleTitle}).`,
  });
  res.status(201).json({ item: serializeLeader(doc.toObject() as unknown as CommitteeMemberShape, { admin: true }) });
});

adminLeadershipRouter.patch("/reorder", async (req, res) => {
  const { orderedIds } = parseOrThrow(reorderSchema, req.body ?? {});
  await reorderCollection("committeemembers", "displayOrder", orderedIds);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.LEADERSHIP_REORDERED,
    targetEntity: "CommitteeMember",
    summary: `Reordered ${orderedIds.length} leadership entries.`,
  });
  const docs = await CommitteeMemberModel.find({}).sort({ displayOrder: 1 }).lean();
  res.status(200).json({
    items: docs.map((doc) => serializeLeader(doc as unknown as CommitteeMemberShape, { admin: true })),
  });
});

adminLeadershipRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "member id");
  const parsed = parseOrThrow(leaderUpdateSchema, req.body ?? {});
  const { photo, cardImage, ...changes } = parsed;
  const update: Record<string, unknown> = { ...changes };
  if (photo === null) update.photo = null;
  if (cardImage === null) update.cardImage = null;
  const existing = await CommitteeMemberModel.findById(id);
  if (!existing) throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");
  const doc = await CommitteeMemberModel.findByIdAndUpdate(
    id,
    { $set: update },
    { new: true, runValidators: true },
  );
  if (!doc) throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");
  if (photo === null && existing.photo?.publicId) {
    await deleteCloudinaryAsset(existing.photo.publicId);
  }
  if (cardImage === null && existing.cardImage?.publicId) {
    await deleteCloudinaryAsset(existing.cardImage.publicId);
  }
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.LEADERSHIP_UPDATED,
    targetEntity: "CommitteeMember",
    targetId: id,
    summary: `Updated leadership member ${doc.name}.`,
  });
  res.status(200).json({ item: serializeLeader(doc.toObject() as unknown as CommitteeMemberShape, { admin: true }) });
});

adminLeadershipRouter.delete("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "member id");
  const doc = await CommitteeMemberModel.findByIdAndDelete(id);
  if (!doc) throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");
  if (doc.photo?.publicId) await deleteCloudinaryAsset(doc.photo.publicId);
  if (doc.cardImage?.publicId) await deleteCloudinaryAsset(doc.cardImage.publicId);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.LEADERSHIP_DELETED,
    targetEntity: "CommitteeMember",
    targetId: id,
    summary: `Deleted leadership member ${doc.name}.`,
  });
  res.status(200).json({ success: true, id });
});

adminLeadershipRouter.post(
  "/:id/photo",
  requireCloudinary,
  imageUpload.single("image"),
  async (req, res) => {
    const id = assertValidObjectId(String(req.params.id ?? ""), "member id");
    const file = requireFile(req);
    const existing = await CommitteeMemberModel.findById(id);
    if (!existing) throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");

    const uploaded = await uploadImage(file, "leadership");
    const photo = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText: altFromBody(req, existing.photo?.altText || existing.name),
    };
    let updated;
    try {
      updated = await CommitteeMemberModel.findByIdAndUpdate(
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
      throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");
    }
    if (existing.photo?.publicId && existing.photo.publicId !== uploaded.publicId) {
      await deleteCloudinaryAsset(existing.photo.publicId);
    }
    const actor = adminOf(res);
    await writeAuditLog({
      actor,
      action: AUDIT.LEADERSHIP_UPDATED,
      targetEntity: "CommitteeMember",
      targetId: id,
      summary: `Updated 4:5 portrait for ${updated.name}.`,
    });
    res.status(200).json({ item: serializeLeader(updated.toObject() as unknown as CommitteeMemberShape, { admin: true }) });
  },
);

adminLeadershipRouter.delete("/:id/photo", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "member id");
  const existing = await CommitteeMemberModel.findById(id);
  if (!existing) throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");
  const oldPublicId = existing.photo?.publicId;
  const updated = await CommitteeMemberModel.findByIdAndUpdate(
    id,
    { $set: { photo: null } },
    { new: true },
  );
  if (!updated) throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");
  if (oldPublicId) await deleteCloudinaryAsset(oldPublicId);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.LEADERSHIP_UPDATED,
    targetEntity: "CommitteeMember",
    targetId: id,
    summary: `Removed portrait for ${updated.name}.`,
  });
  res.status(200).json({ item: serializeLeader(updated.toObject() as unknown as CommitteeMemberShape, { admin: true }) });
});

adminLeadershipRouter.post(
  "/:id/card-image",
  requireCloudinary,
  imageUpload.single("image"),
  async (req, res) => {
    const id = assertValidObjectId(String(req.params.id ?? ""), "member id");
    const file = requireFile(req);
    const existing = await CommitteeMemberModel.findById(id);
    if (!existing) throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");

    const uploaded = await uploadImage(file, "leadership");
    const cardImage = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText: altFromBody(req, existing.cardImage?.altText || existing.name),
    };
    let updated;
    try {
      updated = await CommitteeMemberModel.findByIdAndUpdate(
        id,
        { $set: { cardImage } },
        { new: true, runValidators: true },
      );
    } catch (error) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw error;
    }
    if (!updated) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");
    }
    if (existing.cardImage?.publicId && existing.cardImage.publicId !== uploaded.publicId) {
      await deleteCloudinaryAsset(existing.cardImage.publicId);
    }
    const actor = adminOf(res);
    await writeAuditLog({
      actor,
      action: AUDIT.LEADERSHIP_UPDATED,
      targetEntity: "CommitteeMember",
      targetId: id,
      summary: `Updated ready-made card image for ${updated.name}.`,
    });
    res.status(200).json({ item: serializeLeader(updated.toObject() as unknown as CommitteeMemberShape, { admin: true }) });
  },
);

adminLeadershipRouter.delete("/:id/card-image", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "member id");
  const existing = await CommitteeMemberModel.findById(id);
  if (!existing) throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");
  const oldPublicId = existing.cardImage?.publicId;
  const updated = await CommitteeMemberModel.findByIdAndUpdate(
    id,
    { $set: { cardImage: null } },
    { new: true },
  );
  if (!updated) throw new ApiError(404, "MEMBER_NOT_FOUND", "Leadership member not found.");
  if (oldPublicId) await deleteCloudinaryAsset(oldPublicId);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.LEADERSHIP_UPDATED,
    targetEntity: "CommitteeMember",
    targetId: id,
    summary: `Removed ready-made card image for ${updated.name}.`,
  });
  res.status(200).json({ item: serializeLeader(updated.toObject() as unknown as CommitteeMemberShape, { admin: true }) });
});

/* -------------------------------------------------------------------------- */
/*                                    Blog                                    */
/* -------------------------------------------------------------------------- */

export const adminBlogRouter: Router = Router();
adminBlogRouter.use(requireAdmin, requireDatabase);

adminBlogRouter.get("/", async (_req, res) => {
  const docs = await BlogPostModel.find({}).sort({ createdAt: -1 }).lean();
  res.status(200).json({
    items: docs.map((doc) => serializeBlogPost(doc as unknown as BlogPostShape, { admin: true })),
  });
});

adminBlogRouter.post("/", async (req, res) => {
  const parsed = parseOrThrow(blogCreateSchema, req.body ?? {});
  let slug: string;
  if (parsed.slug) {
    if (await BlogPostModel.exists({ slug: parsed.slug })) {
      throw new ApiError(409, "SLUG_TAKEN", "A blog post with this slug already exists.");
    }
    slug = parsed.slug;
  } else {
    slug = await generateUniqueSlug(parsed.title, async (candidate) =>
      Boolean(await BlogPostModel.exists({ slug: candidate })),
    );
  }
  const status = parsed.status;
  const publishedAt = parsed.publishedAt ? new Date(parsed.publishedAt) : status === "PUBLISHED" ? new Date() : null;
  const doc = await BlogPostModel.create({
    title: parsed.title,
    slug,
    category: parsed.category,
    excerpt: parsed.excerpt,
    contentMarkdown: sanitizeMarkdown(parsed.contentMarkdown),
    coverImage: null,
    authorName: parsed.authorName,
    authorRole: parsed.authorRole,
    publishedAt,
    status,
  });
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.BLOG_CREATED,
    targetEntity: "BlogPost",
    targetId: String(doc._id),
    summary: `Created blog post "${parsed.title}" (${status}).`,
  });
  res.status(201).json({ item: serializeBlogPost(doc.toObject() as unknown as BlogPostShape, { admin: true }) });
});

adminBlogRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "blog post id");
  const parsed = parseOrThrow(blogUpdateSchema, req.body ?? {});
  const existing = await BlogPostModel.findById(id);
  if (!existing) throw new ApiError(404, "BLOG_NOT_FOUND", "Blog post not found.");

  if (parsed.slug && parsed.slug !== existing.slug) {
    const taken = await BlogPostModel.exists({ slug: parsed.slug, _id: { $ne: id } });
    if (taken) throw new ApiError(409, "SLUG_TAKEN", "A blog post with this slug already exists.");
  }

  const update: Record<string, unknown> = {};
  for (const key of ["title", "slug", "category", "excerpt", "authorName", "authorRole", "status"] as const) {
    if (parsed[key] !== undefined) update[key] = parsed[key];
  }
  if (parsed.contentMarkdown !== undefined) update.contentMarkdown = sanitizeMarkdown(parsed.contentMarkdown);
  if (parsed.publishedAt !== undefined) update.publishedAt = parsed.publishedAt === null ? null : new Date(parsed.publishedAt);
  const status = parsed.status ?? existing.status;
  const publishedAt = parsed.publishedAt !== undefined ? (parsed.publishedAt === null ? null : new Date(parsed.publishedAt)) : existing.publishedAt;
  if (status === "PUBLISHED" && !publishedAt) update.publishedAt = new Date();

  const doc = await BlogPostModel.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true });
  if (!doc) throw new ApiError(404, "BLOG_NOT_FOUND", "Blog post not found.");
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.BLOG_UPDATED,
    targetEntity: "BlogPost",
    targetId: id,
    summary: `Updated blog post "${doc.title}" (${Object.keys(update).join(", ")}).`,
  });
  res.status(200).json({ item: serializeBlogPost(doc.toObject() as unknown as BlogPostShape, { admin: true }) });
});

adminBlogRouter.delete("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "blog post id");
  const doc = await BlogPostModel.findByIdAndDelete(id);
  if (!doc) throw new ApiError(404, "BLOG_NOT_FOUND", "Blog post not found.");
  if (doc.coverImage?.publicId) await deleteCloudinaryAsset(doc.coverImage.publicId);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.BLOG_DELETED,
    targetEntity: "BlogPost",
    targetId: id,
    summary: `Deleted blog post "${doc.title}".`,
  });
  res.status(200).json({ success: true, id });
});

adminBlogRouter.post(
  "/:id/cover",
  requireCloudinary,
  imageUpload.single("image"),
  async (req, res) => {
    const id = assertValidObjectId(String(req.params.id ?? ""), "blog post id");
    const file = requireFile(req);
    const existing = await BlogPostModel.findById(id);
    if (!existing) throw new ApiError(404, "BLOG_NOT_FOUND", "Blog post not found.");

    const uploaded = await uploadImage(file, "blog");
    const coverImage = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText: altFromBody(req, existing.coverImage?.altText || existing.title),
    };
    let updated;
    try {
      updated = await BlogPostModel.findByIdAndUpdate(id, { $set: { coverImage } }, { new: true, runValidators: true });
    } catch (error) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw error;
    }
    if (!updated) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw new ApiError(404, "BLOG_NOT_FOUND", "Blog post not found.");
    }
    if (existing.coverImage?.publicId && existing.coverImage.publicId !== uploaded.publicId) {
      await deleteCloudinaryAsset(existing.coverImage.publicId);
    }
    const actor = adminOf(res);
    await writeAuditLog({
      actor,
      action: AUDIT.BLOG_UPDATED,
      targetEntity: "BlogPost",
      targetId: id,
      summary: `Updated cover image for blog post "${updated.title}".`,
    });
    res.status(200).json({ item: serializeBlogPost(updated.toObject() as unknown as BlogPostShape, { admin: true }) });
  },
);

adminBlogRouter.delete("/:id/cover", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "blog post id");
  const existing = await BlogPostModel.findById(id);
  if (!existing) throw new ApiError(404, "BLOG_NOT_FOUND", "Blog post not found.");
  const oldPublicId = existing.coverImage?.publicId;
  const updated = await BlogPostModel.findByIdAndUpdate(id, { $set: { coverImage: null } }, { new: true });
  if (!updated) throw new ApiError(404, "BLOG_NOT_FOUND", "Blog post not found.");
  if (oldPublicId) await deleteCloudinaryAsset(oldPublicId);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.BLOG_UPDATED,
    targetEntity: "BlogPost",
    targetId: id,
    summary: `Removed cover image for blog post "${updated.title}".`,
  });
  res.status(200).json({ item: serializeBlogPost(updated.toObject() as unknown as BlogPostShape, { admin: true }) });
});

/* -------------------------------------------------------------------------- */
/*                                Announcements                               */
/* -------------------------------------------------------------------------- */

export const adminAnnouncementsRouter: Router = Router();
adminAnnouncementsRouter.use(requireAdmin, requireDatabase);

adminAnnouncementsRouter.get("/", async (_req, res) => {
  const docs = await AnnouncementModel.find({}).sort({ createdAt: -1 }).lean();
  res.status(200).json({
    items: docs.map((doc) => serializeAnnouncement(doc as unknown as AnnouncementShape)),
  });
});

adminAnnouncementsRouter.post("/", async (req, res) => {
  const parsed = parseOrThrow(announcementCreateSchema, req.body ?? {});
  const cohortId = parsed.cohortId ? new Types.ObjectId(parsed.cohortId) : null;
  if (parsed.scope === "COHORT") {
    if (!cohortId) throw new ApiError(400, "VALIDATION_ERROR", "cohortId is required for COHORT announcements.");
    const cohortExists = await CohortModel.exists({ _id: cohortId });
    if (!cohortExists) throw new ApiError(404, "COHORT_NOT_FOUND", "Selected cohort not found.");
  }
  const actor = adminOf(res);
  const doc = await AnnouncementModel.create({
    title: parsed.title,
    body: parsed.body,
    scope: parsed.scope,
    cohortId: parsed.scope === "COHORT" ? cohortId : null,
    priority: parsed.priority,
    expiresAt: parsed.expiresAt ? new Date(parsed.expiresAt) : null,
    createdBy: actor.id,
  });
  await writeAuditLog({
    actor,
    action: AUDIT.ANNOUNCEMENT_CREATED,
    targetEntity: "Announcement",
    targetId: String(doc._id),
    targetCohortId: parsed.scope === "COHORT" ? parsed.cohortId ?? null : null,
    summary: `Created ${parsed.priority} ${parsed.scope} announcement "${parsed.title}".`,
  });
  await notifyAnnouncementAudience(
    {
      scope: parsed.scope,
      cohortId: parsed.scope === "COHORT" ? parsed.cohortId ?? null : null,
      title: doc.title,
      priority: doc.priority,
    },
    actor.id,
  );
  res.status(201).json({ item: serializeAnnouncement(doc.toObject() as unknown as AnnouncementShape) });
});

adminAnnouncementsRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "announcement id");
  const parsed = parseOrThrow(announcementUpdateSchema, req.body ?? {});
  const existing = await AnnouncementModel.findById(id);
  if (!existing) throw new ApiError(404, "ANNOUNCEMENT_NOT_FOUND", "Announcement not found.");

  const update: Record<string, unknown> = {};
  for (const key of ["title", "body", "scope", "priority"] as const) {
    if (parsed[key] !== undefined) update[key] = parsed[key];
  }
  if (parsed.expiresAt !== undefined) update.expiresAt = parsed.expiresAt === null ? null : new Date(parsed.expiresAt);
  const finalScope = parsed.scope ?? existing.scope;
  let finalCohortId = existing.cohortId ? String(existing.cohortId) : null;
  if (parsed.cohortId !== undefined) finalCohortId = parsed.cohortId;
  if (finalScope === "COHORT") {
    if (!finalCohortId) throw new ApiError(400, "VALIDATION_ERROR", "cohortId is required for COHORT announcements.");
    const cohortExists = await CohortModel.exists({ _id: finalCohortId });
    if (!cohortExists) throw new ApiError(404, "COHORT_NOT_FOUND", "Selected cohort not found.");
    update.cohortId = new Types.ObjectId(finalCohortId);
  } else if (parsed.cohortId !== undefined || parsed.scope !== undefined) {
    update.cohortId = null;
  }
  const doc = await AnnouncementModel.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true });
  if (!doc) throw new ApiError(404, "ANNOUNCEMENT_NOT_FOUND", "Announcement not found.");
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.ANNOUNCEMENT_UPDATED,
    targetEntity: "Announcement",
    targetId: id,
    summary: `Updated announcement "${doc.title}".`,
  });
  res.status(200).json({ item: serializeAnnouncement(doc.toObject() as unknown as AnnouncementShape) });
});

adminAnnouncementsRouter.delete("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "announcement id");
  const doc = await AnnouncementModel.findByIdAndDelete(id);
  if (!doc) throw new ApiError(404, "ANNOUNCEMENT_NOT_FOUND", "Announcement not found.");
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.ANNOUNCEMENT_DELETED,
    targetEntity: "Announcement",
    targetId: id,
    summary: `Deleted announcement "${doc.title}".`,
  });
  res.status(200).json({ success: true, id });
});

/* -------------------------------------------------------------------------- */
/*                                  Partners                                  */
/* -------------------------------------------------------------------------- */

export const adminPartnersRouter: Router = Router();
adminPartnersRouter.use(requireAdmin, requireDatabase);

adminPartnersRouter.get("/", async (_req, res) => {
  const docs = await PartnerOrgModel.find({}).sort({ displayOrder: 1, createdAt: 1 }).lean();
  res.status(200).json({
    items: docs.map((doc) => serializePartner(doc as unknown as PartnerOrgShape, { admin: true })),
  });
});

adminPartnersRouter.post("/", async (req, res) => {
  const parsed = parseOrThrow(partnerCreateSchema, req.body ?? {});
  let displayOrder = parsed.displayOrder;
  if (displayOrder === undefined) {
    const last = await PartnerOrgModel.findOne().sort({ displayOrder: -1 }).select("displayOrder").lean();
    displayOrder = (last?.displayOrder ?? -1) + 1;
  }
  const doc = await PartnerOrgModel.create({ ...parsed, displayOrder, logo: null });
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.PARTNER_CREATED,
    targetEntity: "PartnerOrg",
    targetId: String(doc._id),
    summary: `Added partner ${parsed.name} (${parsed.type}).`,
  });
  res.status(201).json({ item: serializePartner(doc.toObject() as unknown as PartnerOrgShape, { admin: true }) });
});

adminPartnersRouter.patch("/reorder", async (req, res) => {
  const { orderedIds } = parseOrThrow(reorderSchema, req.body ?? {});
  await reorderCollection("partnerorgs", "displayOrder", orderedIds);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.PARTNER_REORDERED,
    targetEntity: "PartnerOrg",
    summary: `Reordered ${orderedIds.length} partners.`,
  });
  const docs = await PartnerOrgModel.find({}).sort({ displayOrder: 1 }).lean();
  res.status(200).json({
    items: docs.map((doc) => serializePartner(doc as unknown as PartnerOrgShape, { admin: true })),
  });
});

adminPartnersRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "partner id");
  const parsed = parseOrThrow(partnerUpdateSchema, req.body ?? {});
  const doc = await PartnerOrgModel.findByIdAndUpdate(id, { $set: parsed }, { new: true, runValidators: true });
  if (!doc) throw new ApiError(404, "PARTNER_NOT_FOUND", "Partner not found.");
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.PARTNER_UPDATED,
    targetEntity: "PartnerOrg",
    targetId: id,
    summary: `Updated partner ${doc.name}.`,
  });
  res.status(200).json({ item: serializePartner(doc.toObject() as unknown as PartnerOrgShape, { admin: true }) });
});

adminPartnersRouter.delete("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "partner id");
  const doc = await PartnerOrgModel.findByIdAndDelete(id);
  if (!doc) throw new ApiError(404, "PARTNER_NOT_FOUND", "Partner not found.");
  if (doc.logo?.publicId) await deleteCloudinaryAsset(doc.logo.publicId);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.PARTNER_DELETED,
    targetEntity: "PartnerOrg",
    targetId: id,
    summary: `Deleted partner ${doc.name}.`,
  });
  res.status(200).json({ success: true, id });
});

adminPartnersRouter.post(
  "/:id/logo",
  requireCloudinary,
  imageUpload.single("image"),
  async (req, res) => {
    const id = assertValidObjectId(String(req.params.id ?? ""), "partner id");
    const file = requireFile(req);
    const existing = await PartnerOrgModel.findById(id);
    if (!existing) throw new ApiError(404, "PARTNER_NOT_FOUND", "Partner not found.");

    const uploaded = await uploadImage(file, "partners");
    const logo = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText: altFromBody(req, existing.logo?.altText || existing.name),
    };
    let updated;
    try {
      updated = await PartnerOrgModel.findByIdAndUpdate(id, { $set: { logo } }, { new: true, runValidators: true });
    } catch (error) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw error;
    }
    if (!updated) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw new ApiError(404, "PARTNER_NOT_FOUND", "Partner not found.");
    }
    if (existing.logo?.publicId && existing.logo.publicId !== uploaded.publicId) {
      await deleteCloudinaryAsset(existing.logo.publicId);
    }
    const actor = adminOf(res);
    await writeAuditLog({
      actor,
      action: AUDIT.PARTNER_UPDATED,
      targetEntity: "PartnerOrg",
      targetId: id,
      summary: `Updated logo for partner ${updated.name}.`,
    });
    res.status(200).json({ item: serializePartner(updated.toObject() as unknown as PartnerOrgShape, { admin: true }) });
  },
);

adminPartnersRouter.delete("/:id/logo", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "partner id");
  const existing = await PartnerOrgModel.findById(id);
  if (!existing) throw new ApiError(404, "PARTNER_NOT_FOUND", "Partner not found.");
  const oldPublicId = existing.logo?.publicId;
  const updated = await PartnerOrgModel.findByIdAndUpdate(id, { $set: { logo: null } }, { new: true });
  if (!updated) throw new ApiError(404, "PARTNER_NOT_FOUND", "Partner not found.");
  if (oldPublicId) await deleteCloudinaryAsset(oldPublicId);
  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.PARTNER_UPDATED,
    targetEntity: "PartnerOrg",
    targetId: id,
    summary: `Removed logo for partner ${updated.name}.`,
  });
  res.status(200).json({ item: serializePartner(updated.toObject() as unknown as PartnerOrgShape, { admin: true }) });
});

/** Silence unused import warning for mongoDb (reserved for future partner analytics). */
export const _mongoDb = mongoDb;
