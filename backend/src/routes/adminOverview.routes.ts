import { Router } from "express";
import { adminOf } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import {
  getOrCreateSiteContent,
  serializeSiteContent,
  toIso,
} from "../lib/cms.js";
import { ApiError, parseOrThrow, parsePagination } from "../lib/http.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import {
  SITE_CONTENT_KEY,
  SiteContentModel,
  type SiteContentShape,
} from "../models/SiteContent.js";
import { AuditLogModel } from "../models/AuditLog.js";
import { CampusEventModel } from "../models/Event.js";
import { CohortModel, DEPARTMENTS } from "../models/Cohort.js";
import { ContactMessageModel } from "../models/ContactMessage.js";
import { DonationRecordModel } from "../models/DonationRecord.js";
import { MediaAssetModel } from "../models/MediaAsset.js";
import { PartnerOrgModel } from "../models/PartnerOrg.js";
import { StudyResourceModel } from "../models/StudyResource.js";
import { siteContentUpdateSchema } from "../validators/cms.validators.js";
import { mongoDb } from "../lib/mongo.js";

export const adminOverviewRouter: Router = Router();
adminOverviewRouter.use(requireAdmin, requireDatabase);

/* -------------------------------- Overview -------------------------------- */

adminOverviewRouter.get("/overview", async (_req, res) => {
  const [
    totalUsers,
    pendingStudents,
    activeCohorts,
    pendingDonations,
    pendingProposals,
    flaggedResources,
    activeMedia,
    latestAuditLogs,
  ] = await Promise.all([
    mongoDb.collection("user").countDocuments({}),
    mongoDb
      .collection("user")
      .countDocuments({ role: "STUDENT", status: "PENDING" }),
    CohortModel.countDocuments({ isActive: true }),
    DonationRecordModel.countDocuments({ status: "PENDING" }),
    CampusEventModel.countDocuments({ status: "PENDING_ADMIN" }),
    StudyResourceModel.countDocuments({ needsCheck: true }),
    MediaAssetModel.countDocuments({ isActive: true }),
    AuditLogModel.find({}).sort({ createdAt: -1 }).limit(10).lean(),
  ]);

  res.status(200).json({
    kpis: {
      totalUsers,
      pendingStudents,
      activeCohorts,
      pendingDonations,
      pendingEventProposals: pendingProposals,
      flaggedDriveLinks: flaggedResources,
      activeMediaAssets: activeMedia,
    },
    latestAuditLogs: latestAuditLogs.map((entry) => ({
      id: String(entry._id),
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      action: entry.action,
      targetEntity: entry.targetEntity,
      targetId: entry.targetId,
      targetCohortId: entry.targetCohortId,
      summary: entry.summary,
      createdAt: toIso(entry.createdAt),
    })),
  });
});

/* ------------------------------ Site content ------------------------------ */

adminOverviewRouter.get("/content", async (_req, res) => {
  const content = await getOrCreateSiteContent();
  res.status(200).json({ content: serializeSiteContent(content) });
});

adminOverviewRouter.put("/content", async (req, res) => {
  const update = parseOrThrow(siteContentUpdateSchema, req.body ?? {});
  const content = await SiteContentModel.findOneAndUpdate(
    { key: SITE_CONTENT_KEY },
    { $set: update, $setOnInsert: { key: SITE_CONTENT_KEY } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.CONTENT_UPDATED,
    targetEntity: "SiteContent",
    targetId: SITE_CONTENT_KEY,
    summary: `Updated site content fields: ${Object.keys(update).join(", ")}`,
  });

  res.status(200).json({
    content: serializeSiteContent(content as unknown as SiteContentShape | null),
  });
});

/* ------------------------------- Audit logs ------------------------------- */

adminOverviewRouter.get("/audit-logs", async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};

  const actorId = typeof req.query.actorId === "string" ? req.query.actorId.trim() : "";
  const cohortId = typeof req.query.cohortId === "string" ? req.query.cohortId.trim() : "";
  const action = typeof req.query.action === "string" ? req.query.action.trim() : "";
  const fromDate = typeof req.query.fromDate === "string" ? req.query.fromDate.trim() : "";
  const toDate = typeof req.query.toDate === "string" ? req.query.toDate.trim() : "";

  if (actorId) filter.actorId = actorId;
  if (cohortId) filter.targetCohortId = cohortId;
  if (action) filter.action = { $regex: action.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };

  if (fromDate || toDate) {
    const range: Record<string, Date> = {};
    if (fromDate) {
      const parsed = new Date(fromDate);
      if (Number.isNaN(parsed.getTime())) throw new ApiError(400, "VALIDATION_ERROR", "Invalid fromDate.");
      range.$gte = parsed;
    }
    if (toDate) {
      const parsed = new Date(toDate);
      if (Number.isNaN(parsed.getTime())) throw new ApiError(400, "VALIDATION_ERROR", "Invalid toDate.");
      range.$lte = parsed;
    }
    filter.createdAt = range;
  }

  const [docs, total] = await Promise.all([
    AuditLogModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLogModel.countDocuments(filter),
  ]);

  res.status(200).json({
    items: docs.map((entry) => ({
      id: String(entry._id),
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      action: entry.action,
      targetEntity: entry.targetEntity,
      targetId: entry.targetId,
      targetCohortId: entry.targetCohortId,
      summary: entry.summary,
      createdAt: toIso(entry.createdAt),
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

/* --------------------------- Idempotent seed ------------------------------ */

const BASELINE_COHORTS = [
  { batchNumber: 1, batchLabel: "Batch 01 (2024-25)", session: "2024-25", activeLevelTerm: "L-1 T-2" },
  { batchNumber: 2, batchLabel: "Batch 02 (2025-26)", session: "2025-26", activeLevelTerm: "L-1 T-1" },
];

const BASELINE_EVENTS = [
  {
    title: "Personal Branding Masterclass",
    slug: "personal-branding-masterclass",
    category: "WORKSHOP",
    date: "2026-07-31",
    collaborators: ["JTEC Debate Club"],
    shortSummary: "Collaboration with JTEC Debate Club on personal branding.",
    description:
      "Career Club STEC (CCS) collaborated with JTEC Debate Club for a Personal Branding Masterclass on 31 July 2026.",
  },
  {
    title: "Textile Olympiad 5.0",
    slug: "textile-olympiad-5-0",
    category: "COMPETITION",
    date: "2026-08-14",
    collaborators: ["JTEC Career Club"],
    shortSummary: "Official club partner with JTEC Career Club for Textile Olympiad 5.0.",
    description:
      "Career Club STEC (CCS) partnered with JTEC Career Club as Official Club Partner for Textile Olympiad 5.0 on 14 August 2026.",
  },
  {
    title: "Orientation & Fresher Reception 2026",
    slug: "orientation-fresher-reception-2026",
    category: "ORIENTATION",
    date: "2026-08-17",
    collaborators: ["Textile Engineers Association (TEA)"],
    shortSummary: "Partnership with TEA and welcome feature for the STEC 2nd batch.",
    description:
      "Partnership with Textile Engineers Association (TEA) and welcome feature for the STEC 2nd batch at Orientation & Fresher Reception 2026 on 17 August 2026.",
  },
  {
    title: "LinkedIn Profile Building Workshop — Session 01",
    slug: "linkedin-profile-building-workshop-session-01",
    category: "WORKSHOP",
    date: "2026-08-18",
    collaborators: [],
    shortSummary: "Session 01 of the LinkedIn Profile Building Workshop.",
    description:
      "LinkedIn Profile Building Workshop — Session 01, listed for 18 August 2026. Confirm the exact caption date with the founder before publicising.",
  },
  {
    title: "Academic highlight: Level-1 Term-1 top performers",
    slug: "academic-highlight-level-1-term-1-top-performers",
    category: "CAMPUS_FUNCTION",
    date: "2026-08-22",
    collaborators: [],
    shortSummary: "Celebrating Level-1 Term-1 top performers.",
    description:
      "Academic highlight celebrating the Level-1 Term-1 top performers, listed for 22 August 2026.",
  },
  {
    title: "Freshers' Seminar | Career Opportunities in the Textile Sector",
    slug: "freshers-seminar-career-opportunities-textile-sector",
    category: "SEMINAR",
    date: "2026-09-03",
    collaborators: [],
    shortSummary: "Moderated discussion, documentary screening and CCS key ring distribution.",
    description:
      "Freshers' Seminar on Career Opportunities in the Textile Sector, held on 3 September 2026 with a moderated discussion, documentary screening and CCS key ring distribution.",
  },
  {
    title: "Two-Day Online Higher-Study & Research Series",
    slug: "higher-study-research-series-2026",
    category: "SEMINAR",
    date: "2026-09-04",
    endDate: "2026-09-05",
    collaborators: [],
    speaker: "Dr. Pratim Sikdar",
    speakerBio:
      "PhD in Material Science, University of Georgia; Senior Research Engineer/Scientist at PPG Aerospace.",
    shortSummary: "Two-day online series on funded higher study and undergraduate research.",
    description:
      "Two-day online higher-study and research series on 4-5 September 2026.\n\nSession 1: How to Secure a Fully Funded MS or PhD in the USA.\nSession 2: Building Your Research Journey as an Undergraduate.",
  },
];

const BASELINE_PARTNERS = [
  {
    name: "JTEC Career Club",
    type: "CLUB",
    description: "Official club partner for Textile Olympiad 5.0.",
    displayOrder: 0,
  },
  {
    name: "JTEC Debate Club",
    type: "CLUB",
    description: "Collaboration on the Personal Branding Masterclass.",
    displayOrder: 1,
  },
  {
    name: "Textile Engineers Association (TEA)",
    type: "ASSOCIATION",
    description: "Partnership supporting Orientation & Fresher Reception 2026.",
    displayOrder: 2,
  },
];

adminOverviewRouter.post("/seed/baseline", async (_req, res) => {
  const actor = adminOf(res);
  let cohortsCreated = 0;
  let eventsCreated = 0;
  let partnersCreated = 0;

  for (const batch of BASELINE_COHORTS) {
    for (const department of DEPARTMENTS) {
      const result = await CohortModel.updateOne(
        { department, batchNumber: batch.batchNumber },
        {
          $setOnInsert: {
            department,
            batchNumber: batch.batchNumber,
            batchLabel: batch.batchLabel,
            session: batch.session,
            activeLevelTerm: batch.activeLevelTerm,
            crUserId: null,
            isActive: true,
          },
        },
        { upsert: true },
      );
      if (result.upsertedCount > 0) cohortsCreated += 1;
    }
  }

  for (let index = 0; index < BASELINE_EVENTS.length; index += 1) {
    const seed = BASELINE_EVENTS[index]!;
    const result = await CampusEventModel.updateOne(
      { slug: seed.slug },
      {
        $setOnInsert: {
          title: seed.title,
          slug: seed.slug,
          type: "event",
          category: seed.category,
          status: "PUBLISHED",
          visibility: "PUBLIC",
          date: seed.date,
          endDate: "endDate" in seed ? seed.endDate : null,
          startTime: "",
          endTime: null,
          venue: "",
          shortSummary: seed.shortSummary,
          description: seed.description,
          speakerName: "speaker" in seed ? seed.speaker : "",
          speakerBio: "speakerBio" in seed ? seed.speakerBio : "",
          collaborators: seed.collaborators,
          registrationUrl: "",
          registrationDeadline: null,
          coverImage: null,
          gallery: [],
          order: index,
          isFeaturedOnHome: false,
          featuredBadge: "",
          submittedBy: null,
          approvedBy: actor.id,
        },
      },
      { upsert: true },
    );
    if (result.upsertedCount > 0) eventsCreated += 1;
  }

  for (const partner of BASELINE_PARTNERS) {
    const result = await PartnerOrgModel.updateOne(
      { name: partner.name },
      {
        $setOnInsert: {
          name: partner.name,
          type: partner.type,
          logo: null,
          websiteUrl: "",
          description: partner.description,
          displayOrder: partner.displayOrder,
          isActive: true,
        },
      },
      { upsert: true },
    );
    if (result.upsertedCount > 0) partnersCreated += 1;
  }

  await writeAuditLog({
    actor,
    action: AUDIT.BASELINE_SEEDED,
    targetEntity: "BaselineSeed",
    summary: `Baseline seed run: cohorts +${cohortsCreated}, events +${eventsCreated}, partners +${partnersCreated}.`,
  });

  res.status(200).json({
    success: true,
    seeded: {
      cohortsCreated,
      eventsCreated,
      partnersCreated,
    },
  });
});

/** Kept for potential future admin-side contact count charts. */
export const _contactCount = () => ContactMessageModel.countDocuments({});
