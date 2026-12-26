import { Router, type Request, type Response } from "express";
import { Types } from "mongoose";
import { fromNodeHeaders } from "better-auth/node";
import { auth, isAuthConfigured } from "../lib/auth.js";
import { enforceRateLimit } from "../lib/rateLimit.js";
import { mongoDb } from "../lib/mongo.js";
import {
  getPublicHomeData,
  getSiteContent,
  serializeAnnouncement,
  serializeBlogPost,
  serializeEventPublic,
  serializeLeader,
  serializeMediaAsset,
  serializePartner,
  serializeSiteContent,
} from "../lib/cms.js";
import { ApiError, parseOrThrow } from "../lib/http.js";
import {
  notifyAdminsOfContactMessage,
  notifyAdminsOfDonation,
  notifyApprovalRequest,
} from "../lib/notifications.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { AnnouncementModel, type AnnouncementShape } from "../models/Announcement.js";
import { BlogPostModel, type BlogPostShape } from "../models/BlogPost.js";
import {
  CampusEventModel,
  type CampusEventShape,
} from "../models/Event.js";
import {
  CommitteeMemberModel,
  type CommitteeMemberShape,
} from "../models/CommitteeMember.js";
import { ContactMessageModel } from "../models/ContactMessage.js";
import { MediaAssetModel, type MediaAssetShape } from "../models/MediaAsset.js";
import {
  DONATION_CONFIG_KEY,
  DonationConfigModel,
  type DonationConfigShape,
} from "../models/DonationConfig.js";
import { DonationRecordModel } from "../models/DonationRecord.js";
import {
  serializeDonationConfigAdmin,
  serializeDonationConfigPublic,
} from "../lib/donations.js";
import { PartnerOrgModel, type PartnerOrgShape } from "../models/PartnerOrg.js";
import { CohortModel } from "../models/Cohort.js";
import { TopResultModel } from "../models/TopResult.js";
import { serializeTopResult } from "../lib/topResults.js";
import { publicTopResultsQuerySchema } from "../validators/topResults.validators.js";
import {
  mediaListQuerySchema,
} from "../validators/cms.validators.js";
import {
  publicContactSchema,
  publicJoinSchema,
} from "../validators/admin.validators.js";
import { publicDonationSchema } from "../validators/donations.validators.js";

export const publicRouter: Router = Router();
publicRouter.use(requireDatabase);

/** Aggregated homepage payload (existing homepage contract kept stable). */
publicRouter.get("/home", async (_req, res) => {
  const data = await getPublicHomeData();
  res.set("Cache-Control", "no-store");
  res.status(200).json(data);
});

async function sendPublicSiteContent(_req: Request, res: Response) {
  res.set("Cache-Control", "no-store");
  res.status(200).json(serializeSiteContent(await getSiteContent()));
}

/** Public site bootstrap payload including the public branding object. */
publicRouter.get("/site", sendPublicSiteContent);

/** Public site settings / singleton SiteContent. */
publicRouter.get("/settings", sendPublicSiteContent);

publicRouter.get("/site-content", sendPublicSiteContent);

/** Active media only; optional ?section=banner|campus|gallery. */
publicRouter.get("/media", async (req, res) => {
  const query = parseOrThrow(mediaListQuerySchema, req.query);
  const filter: Record<string, unknown> = { isActive: true };
  if (query.section) filter.section = query.section;
  const docs = await MediaAssetModel.find(filter).sort({ order: 1, createdAt: 1 }).lean();
  res.set("Cache-Control", "no-store");
  res.status(200).json({
    items: docs.map((doc) => serializeMediaAsset(doc as unknown as MediaAssetShape)),
  });
});

/** PUBLISHED + PUBLIC events/programmes, sorted by order ascending. */
publicRouter.get("/events", async (req, res) => {
  const type = typeof req.query.type === "string" ? req.query.type : undefined;
  if (type !== undefined && type !== "event" && type !== "program") {
    throw new ApiError(400, "VALIDATION_ERROR", "type must be 'event' or 'program'.");
  }
  const filter: Record<string, unknown> = { status: "PUBLISHED", visibility: "PUBLIC" };
  if (type) filter.type = type;
  const docs = await CampusEventModel.find(filter).sort({ order: 1, date: 1, startTime: 1 }).lean();
  res.status(200).json({
    items: docs.map((doc) => serializeEventPublic(doc as unknown as CampusEventShape)),
  });
});

publicRouter.get("/events/:slug", async (req, res) => {
  const slug = String(req.params.slug ?? "").trim().toLowerCase();
  if (!slug) throw new ApiError(400, "VALIDATION_ERROR", "Invalid event slug.");
  const doc = await CampusEventModel.findOne({
    slug,
    status: "PUBLISHED",
    visibility: "PUBLIC",
  }).lean();
  if (!doc) throw new ApiError(404, "EVENT_NOT_FOUND", "Event not found.");
  res.status(200).json({ event: serializeEventPublic(doc as unknown as CampusEventShape) });
});

/** Active leadership, ordered for public display. Free-text Role in Club values are kept verbatim. */
publicRouter.get("/leadership", async (req, res) => {
  const docs = await CommitteeMemberModel.find({ isActive: true })
    .sort({ displayOrder: 1, createdAt: 1 })
    .lean();
  const requestedGroup =
    typeof req.query.group === "string" ? req.query.group.trim().toLowerCase() : "";
  const items = docs.map((doc) => ({
    item: serializeLeader(doc as unknown as CommitteeMemberShape),
    storedGroup: String((doc as unknown as CommitteeMemberShape).group ?? "")
      .trim()
      .toLowerCase(),
  }));
  const filtered = requestedGroup
    ? items.filter(({ item, storedGroup }) => {
        const displayGroup = String(item.group ?? "").trim().toLowerCase();
        return displayGroup === requestedGroup || storedGroup === requestedGroup;
      })
    : items;
  res.status(200).json({ items: filtered.map(({ item }) => item) });
});

/** Active partners, ordered for public display. */
publicRouter.get("/partners", async (_req, res) => {
  const docs = await PartnerOrgModel.find({ isActive: true }).sort({ displayOrder: 1, createdAt: 1 }).lean();
  res.status(200).json({
    items: docs.map((doc) => serializePartner(doc as unknown as PartnerOrgShape)),
  });
});

/** Published blog posts, newest first. Markdown is sanitized before returning. */
publicRouter.get("/blog", async (req, res) => {
  const filter: Record<string, unknown> = { status: "PUBLISHED" };
  if (typeof req.query.category === "string" && req.query.category.trim()) {
    filter.category = req.query.category.trim();
  }
  const docs = await BlogPostModel.find(filter).sort({ publishedAt: -1, createdAt: -1 }).lean();
  res.status(200).json({
    items: docs.map((doc) => serializeBlogPost(doc as unknown as BlogPostShape)),
  });
});

publicRouter.get("/blog/:slug", async (req, res) => {
  const slug = String(req.params.slug ?? "").trim().toLowerCase();
  const doc = await BlogPostModel.findOne({ slug, status: "PUBLISHED" }).lean();
  if (!doc) throw new ApiError(404, "POST_NOT_FOUND", "Blog post not found.");
  res.status(200).json({ post: serializeBlogPost(doc as unknown as BlogPostShape) });
});

/** Active, non-expired PUBLIC announcements. */
publicRouter.get("/announcements", async (_req, res) => {
  const now = new Date();
  const docs = await AnnouncementModel.find({
    scope: "PUBLIC",
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  })
    .sort({ priority: 1, createdAt: -1 })
    .lean();
  res.status(200).json({
    items: docs.map((doc) => serializeAnnouncement(doc as unknown as AnnouncementShape)),
  });
});

/**
 * Safe active cohort options for public Department & Batch pickers.
 * Only id, department, batch number/label and current level/term are exposed;
 * no CR names, emails or student data.
 */
publicRouter.get("/cohorts", async (_req, res) => {
  const DEPT_ORDER: Record<string, number> = {
    YARN: 0,
    FABRIC: 1,
    WET_PROCESS: 2,
    APPAREL: 3,
  };
  const docs = await CohortModel.find({ isActive: true })
    .select("department batchNumber batchLabel activeLevelTerm")
    .lean();
  docs.sort(
    (a, b) =>
      a.batchNumber - b.batchNumber ||
      (DEPT_ORDER[a.department] ?? 9) - (DEPT_ORDER[b.department] ?? 9),
  );
  res.status(200).json({
    items: docs.map((doc) => ({
      id: String(doc._id),
      department: doc.department,
      batchNumber: doc.batchNumber,
      batchLabel: doc.batchLabel,
      activeLevelTerm: doc.activeLevelTerm ?? "",
    })),
  });
});

/** Department top results: only active PUBLIC entries, optional ?department=. */
publicRouter.get("/top-results", async (req, res) => {
  const query = parseOrThrow(publicTopResultsQuerySchema, req.query ?? {});
  const filter: Record<string, unknown> = { isActive: true, visibility: "PUBLIC" };
  if (query.department) filter.department = query.department;
  const docs = await TopResultModel.find(filter)
    .sort({ displayOrder: 1, createdAt: -1 })
    .lean();
  res.status(200).json({
    items: docs.map((doc) => serializeTopResult(doc)),
  });
});

/* ------------------------------ Public forms ------------------------------ */

publicRouter.post("/contact", async (req, res) => {
  if (!enforceRateLimit(req, res, { scope: "contact", limit: 12, windowMs: 10 * 60_000 })) {
    return;
  }
  const parsed = parseOrThrow(publicContactSchema, req.body ?? {});
  const doc = await ContactMessageModel.create({
    name: parsed.name,
    email: parsed.email,
    subject: parsed.subject,
    message: parsed.message,
    isRead: false,
    isHandled: false,
    handledBy: null,
  });
  await notifyAdminsOfContactMessage({
    name: parsed.name,
    subject: parsed.subject,
    messageId: String(doc._id),
  });
  res.status(201).json({ success: true, id: String(doc._id) });
});

/**
 * New-member student sign-up for a signed-in user. Only profile
 * fields are accepted (strict schema); role, status and isClubMember are
 * forced server-side and cannot be supplied by the client body.
 */
publicRouter.post("/join", async (req, res) => {
  if (!enforceRateLimit(req, res, { scope: "join", limit: 12, windowMs: 10 * 60_000 })) {
    return;
  }
  if (!isAuthConfigured()) {
    throw new ApiError(
      503,
      "AUTH_NOT_CONFIGURED",
      "Sign-in isn't set up yet. Ask the developer to finish setting up login.",
    );
  }

  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session) {
    throw new ApiError(
      401,
      "UNAUTHORIZED",
      "Sign in first to create your student account.",
    );
  }

  const parsed = parseOrThrow(publicJoinSchema, req.body ?? {});
  const sessionUser = session.user as typeof session.user & {
    status?: string;
  };
  if (sessionUser.status === "APPROVED") {
    throw new ApiError(
      409,
      "ALREADY_MEMBER",
      "You're already a member of Career Club STEC. Open your student portal instead.",
    );
  }
  if (!/^[a-f\d]{24}$/i.test(session.user.id)) {
    throw new ApiError(400, "INVALID_ID", "Invalid user id.");
  }

  const userId = new Types.ObjectId(session.user.id);
  const studentId = parsed.studentId.trim().toUpperCase();
  const duplicate = await mongoDb.collection("user").findOne({
    studentId,
    _id: { $ne: userId },
  });
  if (duplicate) {
    throw new ApiError(
      409,
      "STUDENT_ID_TAKEN",
      "That Student ID is already linked to another account. Check the number or contact the club team.",
    );
  }

  // Always link to a real active Cohort. Prefer cohortId; fall back to the
  // exact department + batchLabel for older clients. Never store a null
  // cohortId when a valid batch was chosen.
  let matchedCohort;
  if (parsed.cohortId) {
    matchedCohort = await CohortModel.findById(parsed.cohortId)
      .select("department batchLabel isActive")
      .lean();
    if (!matchedCohort) {
      throw new ApiError(
        404,
        "COHORT_NOT_FOUND",
        "That batch could not be found. Refresh the page and choose your batch again.",
      );
    }
    if (matchedCohort.isActive !== true) {
      throw new ApiError(
        400,
        "COHORT_INACTIVE",
        "That Department and Batch is not active right now. Choose an active batch.",
      );
    }
  } else {
    matchedCohort = await CohortModel.findOne({
      department: parsed.department,
      batchLabel: (parsed.batchLabel ?? "").trim(),
      isActive: true,
    })
      .select("department batchLabel isActive")
      .lean();
    if (!matchedCohort) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Choose an active Department and Batch from the list.",
      );
    }
  }
  const cohortId = String(matchedCohort._id);
  const department = matchedCohort.department;
  const batchLabel = matchedCohort.batchLabel;

  await mongoDb.collection("user").updateOne(
    { _id: userId },
    {
      $set: {
        cohortId,
        studentId,
        department,
        batchLabel,
        phone: parsed.phone,
        pendingChangeSummary: null,
        role: "STUDENT",
        status: "PENDING",
        isClubMember: false,
        rejectedReason: null,
        approvedBy: null,
        updatedAt: new Date(),
      },
    },
  );
  await notifyApprovalRequest({
    cohortId,
    studentName: String(session.user.name ?? session.user.email ?? "A student"),
    isUpdate: false,
    actorUserId: session.user.id,
  });

  res.status(200).json({ success: true, status: "PENDING" });
});

/* ---------------------------- Public donations --------------------------- */

publicRouter.get("/donations/config", async (_req, res) => {
  const doc = await DonationConfigModel.findOne({ key: DONATION_CONFIG_KEY }).lean();
  res
    .status(200)
    .json(serializeDonationConfigPublic(doc as unknown as DonationConfigShape | null));
});

/** Voluntary donation details. Returns only the created id/status, never donor data. */
publicRouter.post("/donations", async (req, res) => {
  if (!enforceRateLimit(req, res, { scope: "donations", limit: 8, windowMs: 10 * 60_000 })) {
    return;
  }
  const parsed = parseOrThrow(publicDonationSchema, req.body ?? {});
  const configDoc = await DonationConfigModel.findOne({ key: DONATION_CONFIG_KEY }).lean();
  const config = serializeDonationConfigAdmin(
    configDoc as unknown as DonationConfigShape | null,
  );
  if (!config.donationsEnabled) {
    throw new ApiError(
      403,
      "DONATIONS_DISABLED",
      "Donations are turned off right now. Please check back later.",
    );
  }

  let paymentMethodId: string | null = null;
  let paymentMethodLabel = parsed.paymentMethodLabel.trim() || "Not specified";
  if (parsed.paymentMethodId.trim()) {
    const matched = config.paymentMethods.find(
      (method) => method.id === parsed.paymentMethodId.trim() && method.isActive,
    );
    if (!matched) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Choose a payment method from the current list.",
      );
    }
    paymentMethodId = matched.id;
    paymentMethodLabel = matched.label;
  }

  let userId: string | null = null;
  if (isAuthConfigured()) {
    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });
      userId = session?.user?.id ?? null;
    } catch {
      userId = null;
    }
  }

  const transactionId = parsed.transactionId.trim().toUpperCase();
  const duplicate = await DonationRecordModel.exists({ transactionId });
  if (duplicate) {
    throw new ApiError(
      409,
      "DUPLICATE_TRANSACTION",
      "This Transaction ID has already been sent to the club team. If you need to correct something, please contact us.",
    );
  }

  let doc;
  try {
    doc = await DonationRecordModel.create({
      userId,
      donorName: parsed.donorName,
      keepPrivate: parsed.keepPrivate,
      donorType: parsed.donorType,
      email: parsed.email,
      phone: parsed.phone,
      amount: parsed.amount,
      paymentMethodId,
      paymentMethodLabel,
      transactionId,
      note: parsed.note,
      status: "PENDING",
      adminNote: "",
      verifiedBy: null,
      verifiedAt: null,
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new ApiError(
        409,
        "DUPLICATE_TRANSACTION",
        "This Transaction ID has already been sent to the club team. If you need to correct something, please contact us.",
      );
    }
    throw error;
  }

  await notifyAdminsOfDonation({
    donorName: parsed.donorName,
    amount: parsed.amount,
    donationId: String(doc._id),
    actorUserId: userId,
  });

  res.status(201).json({ success: true, id: String(doc._id), status: "PENDING" });
});
