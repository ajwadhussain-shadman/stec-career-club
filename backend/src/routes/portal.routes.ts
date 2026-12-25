import { Router } from "express";
import { Types } from "mongoose";
import {
 addDaysToDateString,
 dayOfWeekForDate,
 dhakaNow,
} from "../lib/dhakaTime.js";
import {
 ApiError,
 assertValidObjectId,
 escapeRegex,
 parseOrThrow,
} from "../lib/http.js";
import {
 isResourceVisible,
 loadTodayEvents,
 loadUpcomingEvents,
 loadVisibleAnnouncements,
 portalEventFilter,
 resolvePortalContext,
 resourceVisibilityOr,
 serializePortalAnnouncement,
 serializePortalEvent,
 serializePortalProfile,
 serializePortalResource,
 startOfDhakaWeek,
 weekDates,
} from "../lib/portal.js";
import {
 hasGenericRoutine,
 serializeDailyDay,
 serializeGenericRoutine,
} from "../lib/routine.js";
import { enforceRateLimit } from "../lib/rateLimit.js";
import { notifyBrokenLink } from "../lib/notifications.js";
import { mongoDb } from "../lib/mongo.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { portalUserOf, requirePortalUser } from "../middleware/requirePortalUser.js";
import { CampusEventModel, type CampusEventShape } from "../models/Event.js";
import { DailyScheduleModel, type DailyScheduleShape } from "../models/DailySchedule.js";
import { TopResultModel } from "../models/TopResult.js";
import { serializeTopResult } from "../lib/topResults.js";
import { portalTopResultsQuerySchema } from "../validators/topResults.validators.js";
import { StudyResourceModel, type StudyResourceShape } from "../models/StudyResource.js";
import {
 portalAnnouncementsQuerySchema,
 portalCohortQuerySchema,
 portalDateQuerySchema,
 portalProfileUpdateSchema,
 portalResourcesQuerySchema,
} from "../validators/portal.validators.js";

export const portalRouter: Router = Router();
portalRouter.use(requireDatabase, requirePortalUser);

type WithId<T> = T & { _id: Types.ObjectId };

const RECENT_REPORT_WINDOW_MS = 10 * 60_000;
const recentReports = new Map<string, number>();

function cleanupRecentReports(now: number): void {
 if (recentReports.size <= 5_000) return;
 for (const [key, reportedAt] of recentReports) {
  if (now - reportedAt >= RECENT_REPORT_WINDOW_MS) recentReports.delete(key);
 }
}

/* --------------------------------- Today ---------------------------------- */

portalRouter.get("/overview", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await resolvePortalContext(portalUserOf(res), query.cohortId);
 const now = dhakaNow();
 const tomorrowDate = addDaysToDateString(now.date, 1);

 const [
  dailyDocs,
  todayEvents,
  visibleAnnouncements,
  allUpcomingEvents,
  resourceCount,
 ] = await Promise.all([
  ctx.cohortDoc
   ? DailyScheduleModel.find({
      cohortId: ctx.cohortDoc._id,
      date: { $in: [now.date, tomorrowDate] },
     }).lean()
   : Promise.resolve([]),
  loadTodayEvents(now.date),
  loadVisibleAnnouncements(ctx),
  loadUpcomingEvents(),
  StudyResourceModel.countDocuments({ $or: resourceVisibilityOr(ctx) }),
 ]);

 const dailyByDate = new Map(
  (dailyDocs as unknown as DailyScheduleShape[]).map((doc) => [doc.date, doc]),
 );
 const today = serializeDailyDay(now.date, dailyByDate.get(now.date));
 const tomorrow = serializeDailyDay(tomorrowDate, dailyByDate.get(tomorrowDate));

 res.status(200).json({
  profile: serializePortalProfile(ctx.user, ctx),
  cohort: ctx.cohort,
  today: {
   ...today,
   time: now.time,
   events: todayEvents,
  },
  tomorrow,
  hasGenericRoutine: hasGenericRoutine(ctx.cohortDoc),
  announcements: visibleAnnouncements.slice(0, 5).map(serializePortalAnnouncement),
  upcomingEvents: allUpcomingEvents.slice(0, 4),
  counts: {
   resources: resourceCount,
   upcomingEvents: allUpcomingEvents.length,
   activeNotices: visibleAnnouncements.length,
  },
  generatedAt: new Date().toISOString(),
  timezone: "Asia/Dhaka",
 });
});

/* -------------------------------- Routine --------------------------------- */

portalRouter.get("/routine", async (req, res) => {
 const query = parseOrThrow(portalDateQuerySchema, req.query ?? {});
 const ctx = await resolvePortalContext(portalUserOf(res), query.cohortId);
 const now = dhakaNow();
 const todayDate = now.date;
 const tomorrowDate = addDaysToDateString(todayDate, 1);

 let weekStart: string;
 if (query.weekStart) {
  if (dayOfWeekForDate(query.weekStart) !== "SAT") {
   throw new ApiError(
    400,
    "VALIDATION_ERROR",
    "weekStart must be a Saturday in YYYY-MM-DD format.",
   );
  }
  weekStart = query.weekStart;
 } else if (query.date) {
  weekStart = startOfDhakaWeek(query.date);
 } else {
  weekStart = startOfDhakaWeek(todayDate);
 }

 const dates = weekDates(weekStart);
 const weekEnd = dates[dates.length - 1] ?? weekStart;
 const queryDates = [...new Set([...dates, todayDate, tomorrowDate])];

 const rawDocs = ctx.cohortDoc
  ? await DailyScheduleModel.find({
     cohortId: ctx.cohortDoc._id,
     date: { $in: queryDates },
    }).lean()
  : [];
 const dailyByDate = new Map(
  (rawDocs as unknown as DailyScheduleShape[]).map((doc) => [doc.date, doc]),
 );

 res.status(200).json({
  cohort: ctx.cohort,
  weekStart,
  weekEnd,
  today: serializeDailyDay(todayDate, dailyByDate.get(todayDate)),
  tomorrow: serializeDailyDay(tomorrowDate, dailyByDate.get(tomorrowDate)),
  days: dates.map((date) => serializeDailyDay(date, dailyByDate.get(date))),
  genericRoutine: serializeGenericRoutine(ctx.cohortDoc),
  generatedAt: new Date().toISOString(),
  timezone: "Asia/Dhaka",
 });
});

/* ------------------------------- Resources -------------------------------- */

portalRouter.get("/resources", async (req, res) => {
 const query = parseOrThrow(portalResourcesQuerySchema, req.query ?? {});
 const ctx = await resolvePortalContext(portalUserOf(res), query.cohortId);

 const kinds = [query.kind, query.type, query.category].filter(
  (value): value is NonNullable<typeof value> => Boolean(value),
 );
 if (new Set(kinds).size > 1) {
  throw new ApiError(
   400,
   "VALIDATION_ERROR",
   "Choose only one study resource type filter.",
  );
 }
 const kind = kinds[0];

 const and: Record<string, unknown>[] = [
  { $or: resourceVisibilityOr(ctx) },
 ];
 if (kind) and.push({ kind });
 if (query.levelTerm) {
  and.push({
   levelTerm: new RegExp(`^${escapeRegex(query.levelTerm)}$`, "i"),
  });
 }
 if (query.q) {
  const regex = new RegExp(escapeRegex(query.q), "i");
  and.push({ $or: [{ title: regex }, { courseCode: regex }, { courseTitle: regex }] });
 }
 const filter = and.length === 1 ? and[0]! : { $and: and };

 const [docs, levelTerms] = await Promise.all([
  StudyResourceModel.find(filter)
   .sort({ kind: 1, levelTerm: 1, courseCode: 1, updatedAt: -1 })
   .lean(),
  StudyResourceModel.distinct("levelTerm", {
   $or: resourceVisibilityOr(ctx),
  }),
 ]);

 const items = (docs as unknown as WithId<StudyResourceShape>[]).map(
  serializePortalResource,
 );

 res.status(200).json({
  cohort: ctx.cohort,
  items,
  total: items.length,
  availableLevelTerms: levelTerms
   .map((term) => String(term ?? "").trim())
   .filter(Boolean)
   .sort((a, b) => a.localeCompare(b)),
 });
});

portalRouter.post("/resources/:id/report-broken", async (req, res) => {
 const user = portalUserOf(res);
 if (
  !enforceRateLimit(req, res, {
   scope: `portal-report:${user.id}`,
   limit: 10,
   windowMs: 10 * 60_000,
  })
 ) {
  return;
 }

 const id = assertValidObjectId(String(req.params.id ?? ""), "resource id");
 const ctx = await resolvePortalContext(user);
 const resource = await StudyResourceModel.findById(id).lean();
 if (!resource) {
  throw new ApiError(404, "RESOURCE_NOT_FOUND", "That study resource could not be found.");
 }
 if (
  !isResourceVisible(
   resource as unknown as StudyResourceShape,
   ctx,
  )
 ) {
  throw new ApiError(
   403,
   "RESOURCE_NOT_VISIBLE",
   "That study resource is not available for your batch or department.",
  );
 }

 const now = Date.now();
 cleanupRecentReports(now);
 const recentKey = `${user.id}:${id}`;
 const lastReportedAt = recentReports.get(recentKey);
 if (lastReportedAt !== undefined && now - lastReportedAt < RECENT_REPORT_WINDOW_MS) {
  return res.status(200).json({
   success: true,
   alreadyReported: true,
   needsCheck: true,
   brokenReportCount: Number(resource.brokenReportCount ?? 0),
   message: "We already received your report for this link.",
  });
 }

 recentReports.set(recentKey, now);
 const updated = await StudyResourceModel.findByIdAndUpdate(
  id,
  { $set: { needsCheck: true }, $inc: { brokenReportCount: 1 } },
  { returnDocument: "after" },
 ).lean();

 if (!updated) {
  throw new ApiError(404, "RESOURCE_NOT_FOUND", "That study resource could not be found.");
 }
 await notifyBrokenLink({
  resourceId: id,
  resourceTitle: String(updated.title ?? resource.title),
  resourceKind: String(updated.kind ?? resource.kind),
  visibility: (updated.visibility ?? resource.visibility) as StudyResourceShape["visibility"],
  cohortId: String(updated.cohortId ?? resource.cohortId),
  actorUserId: user.id,
 });

 return res.status(200).json({
  success: true,
  alreadyReported: false,
  needsCheck: true,
  brokenReportCount: Number(updated.brokenReportCount ?? 0),
  message: "Reported. Your CR and Admin will check this link.",
 });
});

/* ------------------------------- Top Results ------------------------------- */

portalRouter.get("/top-results", async (req, res) => {
  const query = parseOrThrow(portalTopResultsQuerySchema, req.query ?? {});
  const filter: Record<string, unknown> = {
    isActive: true,
    visibility: { $in: ["PUBLIC", "STUDENTS_ONLY"] },
  };
  if (query.department) filter.department = query.department;
  const docs = await TopResultModel.find(filter)
    .sort({ displayOrder: 1, createdAt: -1 })
    .lean();
  res.status(200).json({
    items: docs.map((doc) => serializeTopResult(doc)),
  });
});

/* ------------------------ Notices and events ----------------------------- */

portalRouter.get("/announcements", async (req, res) => {
 const query = parseOrThrow(portalAnnouncementsQuerySchema, req.query ?? {});
 const ctx = await resolvePortalContext(portalUserOf(res), query.cohortId);
 const page = query.page ?? 1;
 const limit = query.limit ?? 20;

 const all = await loadVisibleAnnouncements(ctx);
 const total = all.length;
 const skip = (page - 1) * limit;
 const items = all.slice(skip, skip + limit).map(serializePortalAnnouncement);

 res.status(200).json({
  items,
  pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
 });
});

portalRouter.get("/events", async (req, res) => {
 parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const docs = await CampusEventModel.find(portalEventFilter())
  .sort({ date: 1, startTime: 1, order: 1 })
  .lean();
 const items = (docs as unknown as WithId<CampusEventShape>[]).map(serializePortalEvent);
 res.status(200).json({ items, total: items.length });
});

portalRouter.get("/events/:slug", async (req, res) => {
 const slug = String(req.params.slug ?? "").trim().toLowerCase();
 if (!slug) throw new ApiError(400, "VALIDATION_ERROR", "Invalid event slug.");
 const doc = await CampusEventModel.findOne({
  slug,
  ...portalEventFilter(),
 }).lean();
 if (!doc) throw new ApiError(404, "EVENT_NOT_FOUND", "Event or programme not found.");
 res.status(200).json({ event: serializePortalEvent(doc as unknown as WithId<CampusEventShape>) });
});

/* --------------------------------- Profile -------------------------------- */

portalRouter.get("/profile", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await resolvePortalContext(portalUserOf(res), query.cohortId);
 res.status(200).json({
  profile: serializePortalProfile(ctx.user, ctx),
  cohort: ctx.cohort,
 });
});

portalRouter.patch("/profile", async (req, res) => {
 const user = portalUserOf(res);
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const parsed = parseOrThrow(portalProfileUpdateSchema, req.body ?? {});
 const ctx = await resolvePortalContext(user, query.cohortId);

 const phone = parsed.phone.trim();
 const result = await mongoDb.collection("user").updateOne(
  { _id: new Types.ObjectId(user.id) },
  { $set: { phone, updatedAt: new Date() } },
 );
 if (result.matchedCount === 0) {
  throw new ApiError(401, "UNAUTHORIZED", "Your account could not be found. Please sign in again.");
 }

 const updatedUser = { ...ctx.user, phone };
 res.status(200).json({
  success: true,
  profile: serializePortalProfile(updatedUser, ctx),
  cohort: ctx.cohort,
 });
});
