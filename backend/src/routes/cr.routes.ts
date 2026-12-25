import { Router, type Request } from "express";
import { Types } from "mongoose";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { deleteCloudinaryAsset, uploadImage, type StoredImage } from "../lib/cloudinary.js";
import {
 eventFolderForType,
 generateUniqueSlug,
 serializeAnnouncement,
 serializeCampusEventAdmin,
} from "../lib/cms.js";
import { crEventScope, resolveCrContext, serializeCrStudent, type RawCrStudent } from "../lib/cr.js";
import { parseDriveUrl } from "../lib/drive.js";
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
import { mongoDb } from "../lib/mongo.js";
import {
 loadTodayEvents,
 serializePortalOverride,
 serializePortalResource,
 serializePortalSlot,
 startOfDhakaWeek,
} from "../lib/portal.js";
import {
 copyDailyDraft,
 loadDailyDayView,
 removeGenericRoutineImage,
 resetDailySchedule,
 saveDailySchedule,
 serializeDailyDay,
 serializeGenericRoutine,
 storeGenericRoutineImage,
 updateGenericRoutineDetails,
} from "../lib/routine.js";
import { requireCloudinary } from "../middleware/requireCloudinary.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { crUserOf, requireCrUser } from "../middleware/requireCrUser.js";
import { imageUpload } from "../middleware/upload.js";
import { AnnouncementModel, type AnnouncementShape } from "../models/Announcement.js";
import { CampusEventModel, type CampusEventShape } from "../models/Event.js";
import { DailyScheduleModel, type DailyScheduleShape } from "../models/DailySchedule.js";
import { RoutineSlotModel, DAYS, type RoutineSlotShape } from "../models/RoutineSlot.js";
import { ScheduleOverrideModel, type ScheduleOverrideShape } from "../models/ScheduleOverride.js";
import { StudyResourceModel, type StudyResourceShape } from "../models/StudyResource.js";
import { TopResultModel, type TopResultShape } from "../models/TopResult.js";
import { assertTopResultEntryFields, serializeTopResult } from "../lib/topResults.js";
import {
  topResultCrCreateSchema,
  topResultCrUpdateSchema,
} from "../validators/topResults.validators.js";
import { sanitizeMarkdown } from "../lib/sanitize.js";
import {
 notifyAdmins,
 notifyAnnouncementAudience,
 notifyDepartmentApprovedMembers,
 notifyResourceAudience,
 notifyUsers,
} from "../lib/notifications.js";
import {
 copyDaySchema,
 overrideCreateSchema,
 overrideUpdateSchema,
 slotCreateSchema,
 slotUpdateSchema,
} from "../validators/admin.validators.js";
import {
 crAnnouncementCreateSchema,
 crAnnouncementUpdateSchema,
 crEventCreateSchema,
 crEventUpdateSchema,
 crResourceCreateSchema,
 crResourceUpdateSchema,
 crStudentReviewSchema,
 crStudentsQuerySchema,
} from "../validators/cr.validators.js";
import {
 portalCohortQuerySchema,
 portalDateQuerySchema,
 portalResourcesQuerySchema,
} from "../validators/portal.validators.js";
import {
 dailyCopySchema,
 dailySchedulePutSchema,
 genericRoutineUpdateSchema,
 routineDayQuerySchema,
} from "../validators/routine.validators.js";

export const crRouter: Router = Router();
crRouter.use(requireDatabase, requireCrUser);

type WithId<T> = T & { _id: Types.ObjectId };

async function ctxFromRequest(_req: Request, res: import("express").Response, cohortId?: string) {
 return resolveCrContext(crUserOf(res), cohortId);
}

function validateOverrideShape(input: {
 overrideType: string;
 targetSlotId?: string | null;
 startTime?: string | null;
 endTime?: string | null;
 courseCode?: string;
 courseTitle?: string;
}): void {
 if (input.startTime && input.endTime && input.endTime <= input.startTime) {
  throw new ApiError(400, "INVALID_TIME_RANGE", "End time must be later than start time.");
 }
 if (input.overrideType === "EXTRA_CLASS") {
  if (!input.startTime || !input.endTime || !input.courseCode || !input.courseTitle) {
   throw new ApiError(
    400,
    "VALIDATION_ERROR",
    "An extra class needs a start time, end time, course code, and course name.",
   );
  }
 }
 if (input.overrideType === "RESCHEDULED") {
  if (!input.targetSlotId || !input.startTime || !input.endTime) {
   throw new ApiError(
    400,
    "VALIDATION_ERROR",
    "A moved class needs the class, new start time, and new end time.",
   );
  }
 }
 if (
  (input.overrideType === "CANCELLED" || input.overrideType === "ROOM_SWAP") &&
  !input.targetSlotId
 ) {
  throw new ApiError(400, "VALIDATION_ERROR", "Choose the class this change applies to.");
 }
}

function normalizeEventBody(req: Request): Record<string, unknown> {
 const raw = (req.body ?? {}) as Record<string, unknown>;
 if (typeof raw.saveAsDraft !== "string") return raw;
 const value = raw.saveAsDraft.trim().toLowerCase();
 if (["true", "1", "on", "yes"].includes(value)) return { ...raw, saveAsDraft: true };
 if (["false", "0", "off", "no", ""].includes(value)) return { ...raw, saveAsDraft: false };
 return raw;
}

function validateEventTimes(startTime: string, endTime: string | null | undefined): void {
 if (endTime && !startTime) {
  throw new ApiError(400, "INVALID_TIME_RANGE", "Add a start time when you add an end time.");
 }
 if (endTime && endTime <= startTime) {
  throw new ApiError(400, "INVALID_TIME_RANGE", "End time must be later than start time.");
 }
}

function assertCrEventEditable(
 event: WithId<CampusEventShape>,
 actor: { id: string; role: "CR" | "ADMIN" },
): void {
 if (event.status !== "DRAFT" && event.status !== "PENDING_ADMIN") {
  throw new ApiError(
   403,
   "EVENT_LOCKED",
   "Published or archived events can only be changed by an Admin.",
  );
 }
 if (actor.role !== "ADMIN" && String(event.submittedBy ?? "") !== actor.id) {
  throw new ApiError(403, "FORBIDDEN", "You can only change event ideas you submitted.");
 }
}

function eventResponse(doc: WithId<CampusEventShape>) {
 return serializeCampusEventAdmin(doc);
}

/* -------------------------------- Overview -------------------------------- */

crRouter.get("/overview", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const now = dhakaNow();
 const tomorrowDate = addDaysToDateString(now.date, 1);
 const actorScope = crEventScope(ctx.actor);

 const [dailyDocs, todayEvents, counts] = await Promise.all([
  DailyScheduleModel.find({
   cohortId: ctx.cohortDoc._id,
   date: { $in: [now.date, tomorrowDate] },
  }).lean(),
  loadTodayEvents(now.date),
  Promise.all([
   mongoDb.collection("user").countDocuments({
    role: "STUDENT",
    status: "PENDING",
    cohortId: ctx.cohortId,
   }),
   mongoDb.collection("user").countDocuments({
    role: "STUDENT",
    status: "APPROVED",
    cohortId: ctx.cohortId,
   }),
   StudyResourceModel.countDocuments({
    cohortId: ctx.cohortDoc._id,
    visibility: "COHORT",
    needsCheck: true,
   }),
   AnnouncementModel.countDocuments({
    scope: "COHORT",
    cohortId: ctx.cohortDoc._id,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
   }),
   CampusEventModel.countDocuments({ ...actorScope, status: "PENDING_ADMIN" }),
   CampusEventModel.countDocuments({ ...actorScope, status: "PUBLISHED" }),
  ]),
 ]);

 const dailyByDate = new Map(
  (dailyDocs as unknown as DailyScheduleShape[]).map((doc) => [doc.date, doc]),
 );
 const today = serializeDailyDay(now.date, dailyByDate.get(now.date));
 const tomorrow = serializeDailyDay(tomorrowDate, dailyByDate.get(tomorrowDate));
 const [
  pendingStudents,
  approvedStudents,
  needsFixLinks,
  activeNotices,
  eventIdeasWaiting,
  eventIdeasApproved,
 ] = counts;

 res.status(200).json({
  actor: {
   id: ctx.actor.id,
   name: ctx.actor.name,
   email: ctx.actor.email,
   role: ctx.actor.role,
  },
  cohort: ctx.cohort,
  today: {
   ...today,
   time: now.time,
   events: todayEvents,
  },
  tomorrow,
  counts: {
   pendingStudents,
   approvedStudents,
   needsFixLinks,
   activeNotices,
   eventIdeasWaiting,
   eventIdeasApproved,
  },
  generatedAt: new Date().toISOString(),
  timezone: "Asia/Dhaka",
 });
});

/* --------------------------------- Routine -------------------------------- */

const DAY_ORDER: Record<string, number> = Object.fromEntries(
 DAYS.map((dayName, index) => [dayName, index]),
);

crRouter.get("/routine", async (req, res) => {
 const query = parseOrThrow(portalDateQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const today = dhakaNow().date;

 let weekStart: string;
 if (query.weekStart) {
  if (dayOfWeekForDate(query.weekStart) !== "SAT") {
   throw new ApiError(400, "VALIDATION_ERROR", "weekStart must be a Saturday in YYYY-MM-DD format.");
  }
  weekStart = query.weekStart;
 } else if (query.date) {
  weekStart = startOfDhakaWeek(query.date);
 } else {
  weekStart = startOfDhakaWeek(today);
 }

 // Template slots only. Real student-facing classes come from DailySchedule.
 const slotDocs = (await RoutineSlotModel.find({ cohortId: ctx.cohortDoc._id }).lean()) as unknown as WithId<RoutineSlotShape>[];
 const regularSlots = [...slotDocs].sort(
  (a, b) =>
   (DAY_ORDER[a.dayOfWeek] ?? 0) - (DAY_ORDER[b.dayOfWeek] ?? 0) ||
   a.startTime.localeCompare(b.startTime),
 );

 res.status(200).json({
  cohort: ctx.cohort,
  weekStart,
  weekEnd: addDaysToDateString(weekStart, 6),
  today,
  regularSlots: regularSlots.map(serializePortalSlot),
  generatedAt: new Date().toISOString(),
  timezone: "Asia/Dhaka",
 });
});

/* --------------------- Confirmed daily classes (nightly) ------------------ */

crRouter.get("/routine/day", async (req, res) => {
 const query = parseOrThrow(routineDayQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const view = await loadDailyDayView(ctx.cohortDoc, query.date);
 res.status(200).json({ cohort: ctx.cohort, ...view });
});

crRouter.put("/routine/day", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const parsed = parseOrThrow(dailySchedulePutSchema, req.body ?? {});
 await saveDailySchedule(ctx.cohortDoc, ctx.actor, parsed);
 const view = await loadDailyDayView(ctx.cohortDoc, parsed.date);
 res.status(200).json({ success: true, cohort: ctx.cohort, ...view });
});

crRouter.delete("/routine/day", async (req, res) => {
 const query = parseOrThrow(routineDayQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 await resetDailySchedule(ctx.cohortDoc, ctx.actor, query.date);
 const view = await loadDailyDayView(ctx.cohortDoc, query.date);
 res.status(200).json({ success: true, cohort: ctx.cohort, ...view });
});

crRouter.post("/routine/day/copy", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const parsed = parseOrThrow(dailyCopySchema, req.body ?? {});
 const result = await copyDailyDraft(ctx.cohortDoc, parsed);
 res.status(200).json(result);
});

/* ------------------------- Official / generic routine --------------------- */

crRouter.get("/routine/generic", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 res.status(200).json({
  cohort: ctx.cohort,
  genericRoutine: serializeGenericRoutine(ctx.cohortDoc),
 });
});

crRouter.patch("/routine/generic", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const parsed = parseOrThrow(genericRoutineUpdateSchema, req.body ?? {});
 const next = await updateGenericRoutineDetails(ctx.cohortId, ctx.actor, parsed);
 res.status(200).json({
  cohort: ctx.cohort,
  genericRoutine: serializeGenericRoutine({ genericRoutine: next }),
 });
});

crRouter.post(
 "/routine/generic/image",
 requireCloudinary,
 imageUpload.single("image"),
 async (req, res) => {
  const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
  const ctx = await ctxFromRequest(req, res, query.cohortId);
  if (!req.file) {
   throw new ApiError(400, "NO_FILE", "Choose a photo first, then upload.");
  }
  const altText =
   typeof req.body?.altText === "string" ? req.body.altText.trim().slice(0, 300) : undefined;
  const next = await storeGenericRoutineImage(
   ctx.cohortId,
   ctx.actor,
   req.file,
   altText,
  );
  res.status(200).json({
   cohort: ctx.cohort,
   genericRoutine: serializeGenericRoutine({ genericRoutine: next }),
  });
 },
);

crRouter.delete("/routine/generic/image", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const next = await removeGenericRoutineImage(ctx.cohortId, ctx.actor);
 res.status(200).json({
  cohort: ctx.cohort,
  genericRoutine: serializeGenericRoutine({ genericRoutine: next }),
 });
});

/* ------------------------------ Routine slots ----------------------------- */

crRouter.post("/routine/slots", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const parsed = parseOrThrow(slotCreateSchema, req.body ?? {});
 if (parsed.endTime <= parsed.startTime) {
  throw new ApiError(400, "INVALID_TIME_RANGE", "End time must be later than start time.");
 }
 const doc = await RoutineSlotModel.create({
  ...parsed,
  cohortId: ctx.cohortDoc._id,
  updatedBy: ctx.actor.id,
 });
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.ROUTINE_SLOT_CREATED,
  targetEntity: "RoutineSlot",
  targetId: String(doc._id),
  targetCohortId: ctx.cohortId,
  summary: `Added ${parsed.dayOfWeek} ${parsed.startTime}-${parsed.endTime} ${parsed.courseCode} to ${ctx.cohort.department} ${ctx.cohort.batchLabel}.`,
 });
 res.status(201).json({
  item: serializePortalSlot(doc.toObject() as unknown as WithId<RoutineSlotShape>),
 });
});

crRouter.post("/routine/slots/copy-day", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const { sourceDay, targetDay } = parseOrThrow(copyDaySchema, req.body ?? {});

 const sourceSlots = (await RoutineSlotModel.find({
  cohortId: ctx.cohortDoc._id,
  dayOfWeek: sourceDay,
 })
  .sort({ startTime: 1 })
  .lean()) as unknown as WithId<RoutineSlotShape>[];

 if (sourceSlots.length === 0) {
  throw new ApiError(400, "NO_SLOTS_TO_COPY", "That day has no classes to copy yet.");
 }

 const originals = new Set(
  (
   await RoutineSlotModel.find({ cohortId: ctx.cohortDoc._id, dayOfWeek: targetDay })
    .select("startTime endTime courseCode")
    .lean()
  ).map((slot) => `${slot.startTime}|${slot.endTime}|${slot.courseCode}`),
 );

 const created: WithId<RoutineSlotShape>[] = [];
 for (const slot of sourceSlots) {
  const key = `${slot.startTime}|${slot.endTime}|${slot.courseCode}`;
  if (originals.has(key)) continue;
  const doc = await RoutineSlotModel.create({
   cohortId: ctx.cohortDoc._id,
   dayOfWeek: targetDay,
   startTime: slot.startTime,
   endTime: slot.endTime,
   courseCode: slot.courseCode,
   courseTitle: slot.courseTitle,
   type: slot.type,
   room: slot.room,
   teacher: slot.teacher,
   note: slot.note,
   updatedBy: ctx.actor.id,
  });
  created.push(doc.toObject() as unknown as WithId<RoutineSlotShape>);
 }

 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.ROUTINE_COPIED,
  targetEntity: "RoutineSlot",
  targetCohortId: ctx.cohortId,
  summary: `Copied ${created.length} class${created.length === 1 ? "" : "es"} from ${sourceDay} to ${targetDay} for ${ctx.cohort.batchLabel}.`,
 });
 res.status(201).json({ copied: created.length, items: created.map(serializePortalSlot) });
});

crRouter.patch("/routine/slots/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const slotId = assertValidObjectId(String(req.params.id ?? ""), "class id");
 const existing = await RoutineSlotModel.findOne({
  _id: slotId,
  cohortId: ctx.cohortDoc._id,
 }).lean();
 if (!existing) throw new ApiError(404, "SLOT_NOT_FOUND", "That class could not be found in your batch.");
 const parsed = parseOrThrow(slotUpdateSchema, req.body ?? {});
 const startTime = parsed.startTime ?? existing.startTime;
 const endTime = parsed.endTime ?? existing.endTime;
 if (endTime <= startTime) {
  throw new ApiError(400, "INVALID_TIME_RANGE", "End time must be later than start time.");
 }
 const updated = await RoutineSlotModel.findOneAndUpdate(
  { _id: slotId, cohortId: ctx.cohortDoc._id },
  { $set: { ...parsed, updatedBy: ctx.actor.id } },
  { returnDocument: "after", runValidators: true },
 ).lean();
 if (!updated) throw new ApiError(404, "SLOT_NOT_FOUND", "That class could not be found in your batch.");
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.ROUTINE_SLOT_UPDATED,
  targetEntity: "RoutineSlot",
  targetId: slotId,
  targetCohortId: ctx.cohortId,
  summary: `Updated ${updated.dayOfWeek} ${updated.courseCode} (${updated.startTime}-${updated.endTime}).`,
 });
 res.status(200).json({ item: serializePortalSlot(updated as unknown as WithId<RoutineSlotShape>) });
});

crRouter.delete("/routine/slots/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const slotId = assertValidObjectId(String(req.params.id ?? ""), "class id");
 const deleted = await RoutineSlotModel.findOneAndDelete({
  _id: slotId,
  cohortId: ctx.cohortDoc._id,
 }).lean();
 if (!deleted) throw new ApiError(404, "SLOT_NOT_FOUND", "That class could not be found in your batch.");

 await ScheduleOverrideModel.updateMany(
  { cohortId: ctx.cohortDoc._id, targetSlotId: slotId },
  { $set: { targetSlotId: null } },
 );
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.ROUTINE_SLOT_DELETED,
  targetEntity: "RoutineSlot",
  targetId: slotId,
  targetCohortId: ctx.cohortId,
  summary: `Deleted ${deleted.dayOfWeek} ${deleted.startTime}-${deleted.endTime} ${deleted.courseCode}.`,
 });
 res.status(200).json({ success: true, id: slotId });
});

/* ---------------------------- Class changes ------------------------------- */

crRouter.post("/routine/overrides", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const parsed = parseOrThrow(overrideCreateSchema, req.body ?? {});
 validateOverrideShape(parsed);

 if (parsed.targetSlotId) {
  assertValidObjectId(parsed.targetSlotId, "class id");
  const slotExists = await RoutineSlotModel.exists({
   _id: parsed.targetSlotId,
   cohortId: ctx.cohortDoc._id,
  });
  if (!slotExists) throw new ApiError(404, "SLOT_NOT_FOUND", "That class is not in your batch.");
 }
 if (parsed.overrideType === "OFF_DAY") {
  const conflict = await ScheduleOverrideModel.exists({
   cohortId: ctx.cohortDoc._id,
   date: parsed.date,
   overrideType: "OFF_DAY",
  });
  if (conflict) {
   throw new ApiError(409, "OFF_DAY_CONFLICT", "An off day is already set for this date in this batch.");
  }
 }

 const doc = await ScheduleOverrideModel.create({
  cohortId: ctx.cohortDoc._id,
  date: parsed.date,
  overrideType: parsed.overrideType,
  targetSlotId: parsed.targetSlotId ?? null,
  startTime: parsed.startTime ?? null,
  endTime: parsed.endTime ?? null,
  courseCode: parsed.courseCode ?? "",
  courseTitle: parsed.courseTitle ?? "",
  type: parsed.type ?? null,
  room: parsed.room ?? "",
  teacher: parsed.teacher ?? "",
  reason: parsed.reason,
  updatedBy: ctx.actor.id,
 });
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.OVERRIDE_CREATED,
  targetEntity: "ScheduleOverride",
  targetId: String(doc._id),
  targetCohortId: ctx.cohortId,
  summary: `Added ${parsed.overrideType} on ${parsed.date} for ${ctx.cohort.batchLabel}: ${parsed.reason}`,
 });
 res.status(201).json({
  item: serializePortalOverride(doc.toObject() as unknown as WithId<ScheduleOverrideShape>),
 });
});

crRouter.patch("/routine/overrides/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const overrideId = assertValidObjectId(String(req.params.id ?? ""), "class change id");
 const existing = await ScheduleOverrideModel.findOne({
  _id: overrideId,
  cohortId: ctx.cohortDoc._id,
 });
 if (!existing) {
  throw new ApiError(404, "OVERRIDE_NOT_FOUND", "That class change could not be found in your batch.");
 }
 const parsed = parseOrThrow(overrideUpdateSchema, req.body ?? {});
 const merge = <T>(next: T | undefined, current: T): T => (next === undefined ? current : next);
 const overrideType = merge(parsed.overrideType, existing.overrideType);
 const date = merge(parsed.date, existing.date);
 const targetSlotId = merge(
  parsed.targetSlotId === undefined ? undefined : parsed.targetSlotId,
  existing.targetSlotId ? String(existing.targetSlotId) : null,
 );
 const startTime = merge(
  parsed.startTime === undefined ? undefined : parsed.startTime ?? null,
  existing.startTime,
 );
 const endTime = merge(
  parsed.endTime === undefined ? undefined : parsed.endTime ?? null,
  existing.endTime,
 );
 const courseCode = merge(parsed.courseCode, existing.courseCode);
 const courseTitle = merge(parsed.courseTitle, existing.courseTitle);
 const reason = merge(parsed.reason, existing.reason);

 validateOverrideShape({ overrideType, targetSlotId, startTime, endTime, courseCode, courseTitle });

 if (targetSlotId) {
  assertValidObjectId(targetSlotId, "class id");
  const slotExists = await RoutineSlotModel.exists({
   _id: targetSlotId,
   cohortId: ctx.cohortDoc._id,
  });
  if (!slotExists) throw new ApiError(404, "SLOT_NOT_FOUND", "That class is not in your batch.");
 }
 if (overrideType === "OFF_DAY") {
  const conflict = await ScheduleOverrideModel.exists({
   cohortId: ctx.cohortDoc._id,
   date,
   overrideType: "OFF_DAY",
   _id: { $ne: overrideId },
  });
  if (conflict) {
   throw new ApiError(409, "OFF_DAY_CONFLICT", "An off day is already set for this date in this batch.");
  }
 }

 existing.overrideType = overrideType;
 existing.date = date;
 existing.targetSlotId = targetSlotId ? new Types.ObjectId(targetSlotId) : null;
 existing.startTime = startTime;
 existing.endTime = endTime;
 existing.courseCode = courseCode;
 existing.courseTitle = courseTitle;
 existing.type = parsed.type === undefined ? existing.type : parsed.type;
 existing.room = merge(parsed.room, existing.room);
 existing.teacher = merge(parsed.teacher, existing.teacher);
 existing.reason = reason;
 existing.updatedBy = ctx.actor.id;
 await existing.save();

 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.OVERRIDE_UPDATED,
  targetEntity: "ScheduleOverride",
  targetId: overrideId,
  targetCohortId: ctx.cohortId,
  summary: `Updated ${overrideType} on ${date} (${reason}).`,
 });
 res.status(200).json({
  item: serializePortalOverride(existing.toObject() as unknown as WithId<ScheduleOverrideShape>),
 });
});

crRouter.delete("/routine/overrides/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const overrideId = assertValidObjectId(String(req.params.id ?? ""), "class change id");
 const deleted = await ScheduleOverrideModel.findOneAndDelete({
  _id: overrideId,
  cohortId: ctx.cohortDoc._id,
 }).lean();
 if (!deleted) {
  throw new ApiError(404, "OVERRIDE_NOT_FOUND", "That class change could not be found in your batch.");
 }
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.OVERRIDE_DELETED,
  targetEntity: "ScheduleOverride",
  targetId: overrideId,
  targetCohortId: ctx.cohortId,
  summary: `Deleted ${deleted.overrideType} class change for ${deleted.date}.`,
 });
 res.status(200).json({ success: true, id: overrideId });
});

/* ------------------------------- Resources -------------------------------- */

crRouter.get("/resources", async (req, res) => {
 const query = parseOrThrow(portalResourcesQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);

 const kinds = [query.kind, query.type, query.category].filter(
  (value): value is NonNullable<typeof value> => Boolean(value),
 );
 if (new Set(kinds).size > 1) {
  throw new ApiError(400, "VALIDATION_ERROR", "Choose only one resource type filter.");
 }
 const kind = kinds[0];
 const and: Record<string, unknown>[] = [
  { cohortId: ctx.cohortDoc._id, visibility: "COHORT" },
 ];
 if (kind) and.push({ kind });
 if (query.levelTerm) {
  and.push({ levelTerm: new RegExp(`^${escapeRegex(query.levelTerm)}$`, "i") });
 }
 if (query.q) {
  const regex = new RegExp(escapeRegex(query.q), "i");
  and.push({ $or: [{ title: regex }, { courseCode: regex }, { courseTitle: regex }] });
 }
 const filter = and.length === 1 ? and[0]! : { $and: and };

 const [docs, levelTerms] = await Promise.all([
  StudyResourceModel.find(filter).sort({ needsCheck: -1, updatedAt: -1 }).lean(),
  StudyResourceModel.distinct("levelTerm", {
   cohortId: ctx.cohortDoc._id,
   visibility: "COHORT",
  }),
 ]);

 const items = (docs as unknown as WithId<StudyResourceShape>[]).map(serializePortalResource);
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

crRouter.post("/resources", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const parsed = parseOrThrow(crResourceCreateSchema, req.body ?? {});
 const link = parseDriveUrl(parsed.driveUrl);

 const doc = await StudyResourceModel.create({
  kind: parsed.kind,
  title: parsed.title,
  description: parsed.description,
  department: ctx.cohort.department,
  levelTerm: parsed.levelTerm,
  courseCode: parsed.courseCode,
  courseTitle: parsed.courseTitle,
  examType: parsed.kind === "QUESTION" ? parsed.examType ?? null : null,
  examYear: parsed.kind === "QUESTION" ? parsed.examYear ?? null : null,
  batchLabel: ctx.cohort.batchLabel,
  driveUrl: link.driveUrl,
  driveType: link.driveType,
  driveId: link.driveId,
  resourceKey: link.resourceKey,
  cohortId: ctx.cohortDoc._id,
  visibility: "COHORT",
  postedBy: ctx.actor.id,
  posterRole: ctx.actor.role === "ADMIN" ? "ADMIN" : "CR",
  brokenReportCount: 0,
  needsCheck: false,
 });

 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.RESOURCE_CREATED,
  targetEntity: "StudyResource",
  targetId: String(doc._id),
  targetCohortId: ctx.cohortId,
  summary: `Added ${parsed.kind} "${parsed.title}" for ${ctx.cohort.batchLabel} (Drive link only).`,
 });
 await notifyResourceAudience(
  { cohortId: doc.cohortId, visibility: doc.visibility, department: doc.department },
  {
   type: "RESOURCE_POSTED",
   title: "New notes or past questions added",
   message: `${parsed.kind === "QUESTION" ? "Past questions" : "Lecture notes"}: ${parsed.title} for ${ctx.cohort.batchLabel}.`,
   href: "/portal/resources",
   actorUserId: ctx.actor.id,
   cohortId: ctx.cohortId,
   dedupeKey: `resource:${String(doc._id)}`,
  },
 );
 res.status(201).json({
  item: serializePortalResource(doc.toObject() as unknown as WithId<StudyResourceShape>),
 });
});

crRouter.patch("/resources/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const id = assertValidObjectId(String(req.params.id ?? ""), "resource id");
 const existing = await StudyResourceModel.findById(id);
 if (!existing) throw new ApiError(404, "RESOURCE_NOT_FOUND", "That study link could not be found.");
 if (String(existing.cohortId) !== ctx.cohortId || existing.visibility !== "COHORT") {
  throw new ApiError(403, "RESOURCE_NOT_OWNED", "You can only change study links shared with your own batch.");
 }
 const parsed = parseOrThrow(crResourceUpdateSchema, req.body ?? {});
 const update: Record<string, unknown> = {
  department: ctx.cohort.department,
  batchLabel: ctx.cohort.batchLabel,
 };

 for (const key of [
  "kind",
  "title",
  "description",
  "levelTerm",
  "courseCode",
  "courseTitle",
  "examType",
  "examYear",
 ] as const) {
  const value = parsed[key];
  if (value !== undefined) update[key] = value;
 }

 const finalKind = parsed.kind ?? existing.kind;
 if (finalKind === "NOTE") {
  update.examType = null;
  update.examYear = null;
 } else {
  if (parsed.examType === null) update.examType = null;
  if (parsed.examYear === null) update.examYear = null;
 }

 if (parsed.driveUrl !== undefined) {
  const link = parseDriveUrl(parsed.driveUrl);
  update.driveUrl = link.driveUrl;
  update.driveType = link.driveType;
  update.driveId = link.driveId;
  update.resourceKey = link.resourceKey;
  update.needsCheck = false;
  update.brokenReportCount = 0;
 }

 const updated = await StudyResourceModel.findByIdAndUpdate(
  id,
  { $set: update },
  { returnDocument: "after", runValidators: true },
 ).lean();
 if (!updated) throw new ApiError(404, "RESOURCE_NOT_FOUND", "That study link could not be found.");

 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.RESOURCE_UPDATED,
  targetEntity: "StudyResource",
  targetId: id,
  targetCohortId: ctx.cohortId,
  summary: `Updated ${updated.kind} "${updated.title}"${parsed.driveUrl !== undefined ? " (link fixed; Needs New Link cleared)" : ""}.`,
 });
 if (parsed.driveUrl !== undefined && existing.needsCheck) {
  await notifyResourceAudience(
   { cohortId: updated.cohortId, visibility: updated.visibility, department: updated.department },
   {
    type: "RESOURCE_FIXED",
    title: "Study link updated",
    message: `${updated.kind === "QUESTION" ? "Past questions" : "Lecture notes"}: ${updated.title} was fixed for ${ctx.cohort.batchLabel}.`,
    href: "/portal/resources",
    actorUserId: ctx.actor.id,
    cohortId: ctx.cohortId,
    dedupeKey: `resource-fixed:${id}:${updated.updatedAt ? new Date(updated.updatedAt).getTime() : Date.now()}`,
   },
  );
 }
 res.status(200).json({
  item: serializePortalResource(updated as unknown as WithId<StudyResourceShape>),
 });
});

crRouter.delete("/resources/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const id = assertValidObjectId(String(req.params.id ?? ""), "resource id");
 const existing = await StudyResourceModel.findById(id).lean();
 if (!existing) throw new ApiError(404, "RESOURCE_NOT_FOUND", "That study link could not be found.");
 if (String(existing.cohortId) !== ctx.cohortId || existing.visibility !== "COHORT") {
  throw new ApiError(403, "RESOURCE_NOT_OWNED", "You can only delete study links shared with your own batch.");
 }
 await StudyResourceModel.deleteOne({ _id: id });
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.RESOURCE_DELETED,
  targetEntity: "StudyResource",
  targetId: id,
  targetCohortId: ctx.cohortId,
  summary: `Deleted ${existing.kind} "${existing.title}" (Drive link only; no file storage).`,
 });
 res.status(200).json({ success: true, id });
});

/* ------------------------------- Students --------------------------------- */

crRouter.get("/students", async (req, res) => {
 const query = parseOrThrow(crStudentsQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const page = query.page ?? 1;
 const limit = query.limit ?? 20;
 const filter: Record<string, unknown> = {
  role: "STUDENT",
  cohortId: ctx.cohortId,
 };
 if (query.status) filter.status = query.status;
 if (query.search) {
  const regex = new RegExp(escapeRegex(query.search), "i");
  filter.$or = [{ name: regex }, { email: regex }, { studentId: regex }];
 }

 const students = mongoDb.collection<RawCrStudent>("user");
 const [docs, total] = await Promise.all([
  students.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
  students.countDocuments(filter),
 ]);

 res.status(200).json({
  cohort: ctx.cohort,
  items: docs.map(serializeCrStudent),
  pagination: {
   page,
   limit,
   total,
   totalPages: Math.max(1, Math.ceil(total / limit)),
  },
 });
});

crRouter.patch("/students/:id/review", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const studentId = assertValidObjectId(String(req.params.id ?? ""), "student id");
 const parsed = parseOrThrow(crStudentReviewSchema, req.body ?? {});
 const students = mongoDb.collection<RawCrStudent>("user");
 const target = await students.findOne({ _id: new Types.ObjectId(studentId) });
 if (!target) throw new ApiError(404, "STUDENT_NOT_FOUND", "That student account could not be found.");
 if ((target.role ?? "STUDENT") !== "STUDENT") {
  throw new ApiError(403, "FORBIDDEN", "You can only approve or reject student accounts.");
 }
 if (String(target.cohortId ?? "") !== ctx.cohortId) {
  throw new ApiError(403, "STUDENT_NOT_IN_BATCH", "That student is not in your batch.");
 }
 if ((target.status ?? "PENDING") !== "PENDING") {
  throw new ApiError(
   409,
   "INVALID_REVIEW_STATE",
   "Only students waiting for approval can be approved or rejected.",
  );
 }

 const now = new Date();
 const approving = parsed.decision === "approve";
 const setFields: Record<string, unknown> = approving
  ? {
    status: "APPROVED",
    isClubMember: true,
    rejectedReason: null,
    approvedBy: ctx.actor.id,
    pendingChangeSummary: null,
    updatedAt: now,
   }
  : {
    status: "REJECTED",
    isClubMember: false,
    rejectedReason: parsed.rejectedReason?.trim() || null,
    approvedBy: ctx.actor.id,
    pendingChangeSummary: null,
    updatedAt: now,
   };

 const updated = await students.findOneAndUpdate(
  { _id: target._id, role: "STUDENT", cohortId: ctx.cohortId, status: "PENDING" },
  { $set: setFields },
  { returnDocument: "after" },
 );
 if (!updated) {
  throw new ApiError(409, "INVALID_REVIEW_STATE", "That student's status changed. Refresh the page and try again.");
 }

 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.USER_UPDATED,
  targetEntity: "User",
  targetId: studentId,
  targetCohortId: ctx.cohortId,
  summary: approving
   ? `Approved student ${updated.name ?? updated.email ?? studentId} waiting in ${ctx.cohort.batchLabel}; club membership set automatically.`
   : `Rejected student ${updated.name ?? updated.email ?? studentId} waiting in ${ctx.cohort.batchLabel}.`,
 });
 await notifyUsers({
  recipientUserIds: [studentId],
  type: approving ? "ACCOUNT_APPROVED" : "ACCOUNT_REJECTED",
  title: approving ? "Your account is approved" : "Your account was not approved",
  message: approving
   ? "You are now a club member. Open Academics to see your classes and notes."
   : `Your account was not approved.${parsed.rejectedReason?.trim() ? ` Reason: ${parsed.rejectedReason.trim()}` : ""}`,
  href: approving ? "/academics" : "/portal",
  actorUserId: ctx.actor.id,
  cohortId: ctx.cohortId,
 });
 res.status(200).json({ item: serializeCrStudent(updated) });
});

/* ------------------------------ Announcements ----------------------------- */

crRouter.get("/announcements", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const docs = await AnnouncementModel.find({
  scope: "COHORT",
  cohortId: ctx.cohortDoc._id,
 })
  .sort({ createdAt: -1 })
  .lean();
 const sorted = (docs as unknown as WithId<AnnouncementShape>[]).sort((a, b) => {
  const aUrgent = a.priority === "URGENT" ? 0 : 1;
  const bUrgent = b.priority === "URGENT" ? 0 : 1;
  if (aUrgent !== bUrgent) return aUrgent - bUrgent;
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
 });
 res.status(200).json({
  cohort: ctx.cohort,
  items: sorted.map(serializeAnnouncement),
 });
});

crRouter.post("/announcements", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const parsed = parseOrThrow(crAnnouncementCreateSchema, req.body ?? {});
 const doc = await AnnouncementModel.create({
  title: parsed.title,
  body: parsed.body,
  scope: "COHORT",
  cohortId: ctx.cohortDoc._id,
  priority: parsed.priority,
  expiresAt: parsed.expiresAt ? new Date(parsed.expiresAt) : null,
  createdBy: ctx.actor.id,
 });
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.ANNOUNCEMENT_CREATED,
  targetEntity: "Announcement",
  targetId: String(doc._id),
  targetCohortId: ctx.cohortId,
  summary: `Posted ${parsed.priority === "URGENT" ? "urgent " : ""}batch notice "${parsed.title}" for ${ctx.cohort.batchLabel}.`,
 });
 await notifyAnnouncementAudience(
  { scope: "COHORT", cohortId: ctx.cohortId, title: doc.title, priority: doc.priority },
  ctx.actor.id,
 );
 res.status(201).json({
  item: serializeAnnouncement(doc.toObject() as unknown as AnnouncementShape),
 });
});

crRouter.patch("/announcements/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const id = assertValidObjectId(String(req.params.id ?? ""), "notice id");
 const existing = await AnnouncementModel.findOne({
  _id: id,
  scope: "COHORT",
  cohortId: ctx.cohortDoc._id,
 });
 if (!existing) {
  throw new ApiError(404, "ANNOUNCEMENT_NOT_FOUND", "That batch notice could not be found.");
 }
 const parsed = parseOrThrow(crAnnouncementUpdateSchema, req.body ?? {});
 if (parsed.title !== undefined) existing.title = parsed.title;
 if (parsed.body !== undefined) existing.body = parsed.body;
 if (parsed.priority !== undefined) existing.priority = parsed.priority;
 if (parsed.expiresAt !== undefined) {
  existing.expiresAt = parsed.expiresAt ? new Date(parsed.expiresAt) : null;
 }
 await existing.save();
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.ANNOUNCEMENT_UPDATED,
  targetEntity: "Announcement",
  targetId: id,
  targetCohortId: ctx.cohortId,
  summary: `Updated batch notice "${existing.title}" for ${ctx.cohort.batchLabel}.`,
 });
 res.status(200).json({
  item: serializeAnnouncement(existing.toObject() as unknown as AnnouncementShape),
 });
});

crRouter.delete("/announcements/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const id = assertValidObjectId(String(req.params.id ?? ""), "notice id");
 const deleted = await AnnouncementModel.findOneAndDelete({
  _id: id,
  scope: "COHORT",
  cohortId: ctx.cohortDoc._id,
 }).lean();
 if (!deleted) {
  throw new ApiError(404, "ANNOUNCEMENT_NOT_FOUND", "That batch notice could not be found.");
 }
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.ANNOUNCEMENT_DELETED,
  targetEntity: "Announcement",
  targetId: id,
  targetCohortId: ctx.cohortId,
  summary: `Deleted batch notice "${deleted.title}" for ${ctx.cohort.batchLabel}.`,
 });
 res.status(200).json({ success: true, id });
});

/* ------------------------------- Event ideas ------------------------------ */

crRouter.get("/events", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const docs = await CampusEventModel.find(crEventScope(ctx.actor))
  .sort({ createdAt: -1 })
  .lean();
 res.status(200).json({
  cohort: ctx.cohort,
  items: (docs as unknown as WithId<CampusEventShape>[]).map(eventResponse),
 });
});

crRouter.post("/events", imageUpload.single("image"), async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const parsed = parseOrThrow(crEventCreateSchema, normalizeEventBody(req));
 const endTime = parsed.endTime && parsed.endTime !== "" ? parsed.endTime : null;
 validateEventTimes(parsed.startTime, endTime);

 let uploaded: StoredImage | null = null;
 if (req.file) {
  uploaded = await uploadImage(req.file, "events");
 }

 try {
  const slug = await generateUniqueSlug(parsed.title, async (candidate) =>
   Boolean(await CampusEventModel.exists({ slug: candidate })),
  );
  const last = await CampusEventModel.findOne().sort({ order: -1 }).select("order").lean();
  const order = (last?.order ?? -1) + 1;
  const status = parsed.saveAsDraft ? "DRAFT" : "PENDING_ADMIN";
  const doc = await CampusEventModel.create({
   title: parsed.title,
   slug,
   type: "event",
   category: "SEMINAR",
   status,
   visibility: "PUBLIC",
   date: parsed.date,
   endDate: null,
   startTime: parsed.startTime,
   endTime,
   venue: parsed.venue,
   shortSummary: parsed.shortSummary,
   description: sanitizeMarkdown(parsed.description),
   speakerName: "",
   speakerBio: "",
   collaborators: [],
   registrationUrl: "",
   registrationDeadline: null,
   coverImage: uploaded
    ? { url: uploaded.url, publicId: uploaded.publicId, altText: parsed.title }
    : null,
   gallery: [],
   order,
   isFeaturedOnHome: false,
   featuredBadge: "",
   submittedBy: ctx.actor.id,
   approvedBy: null,
  });

  await writeAuditLog({
   actor: ctx.actor,
   action: AUDIT.EVENT_CREATED,
   targetEntity: "CampusEvent",
   targetId: String(doc._id),
   targetCohortId: ctx.cohortId,
   summary: `Submitted event idea "${parsed.title}" (${status}) on ${parsed.date}${uploaded ? " with cover photo" : ""}.`,
  });
  if (status === "PENDING_ADMIN") {
   await notifyAdmins({
    type: "EVENT_IDEA_SUBMITTED",
    title: "New event idea from CR",
    message: `${ctx.actor.name || "A CR"} submitted "${parsed.title}" for ${ctx.cohort.batchLabel}.`,
    href: "/admin/content?section=events",
    actorUserId: ctx.actor.id,
    cohortId: ctx.cohortId,
    dedupeKey: `event-idea:${String(doc._id)}`,
   });
  }
  res.status(201).json({
   item: eventResponse(doc.toObject() as unknown as WithId<CampusEventShape>),
  });
 } catch (error) {
  if (uploaded) await deleteCloudinaryAsset(uploaded.publicId);
  throw error;
 }
});

crRouter.patch("/events/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const id = assertValidObjectId(String(req.params.id ?? ""), "event idea id");
 const existing = await CampusEventModel.findById(id);
 if (!existing) throw new ApiError(404, "EVENT_NOT_FOUND", "That event idea could not be found.");
 assertCrEventEditable(existing.toObject() as unknown as WithId<CampusEventShape>, ctx.actor);
 const parsed = parseOrThrow(crEventUpdateSchema, normalizeEventBody(req));

 const finalStart = parsed.startTime ?? existing.startTime;
 const finalEnd =
  parsed.endTime !== undefined ? parsed.endTime && parsed.endTime !== "" ? parsed.endTime : null : existing.endTime;
 validateEventTimes(finalStart, finalEnd);

 const update: Record<string, unknown> = {};
 if (parsed.title !== undefined) update.title = parsed.title;
 if (parsed.date !== undefined) update.date = parsed.date;
 if (parsed.startTime !== undefined) update.startTime = parsed.startTime;
 if (parsed.endTime !== undefined) update.endTime = finalEnd;
 if (parsed.venue !== undefined) update.venue = parsed.venue;
 if (parsed.shortSummary !== undefined) update.shortSummary = parsed.shortSummary;
 if (parsed.description !== undefined) update.description = sanitizeMarkdown(parsed.description);
 if (parsed.saveAsDraft !== undefined) {
  update.status = parsed.saveAsDraft ? "DRAFT" : "PENDING_ADMIN";
 }
 if (Object.keys(update).length === 0) {
  throw new ApiError(400, "VALIDATION_ERROR", "Provide at least one field to update.");
 }

 const updated = await CampusEventModel.findByIdAndUpdate(
  id,
  { $set: update },
  { returnDocument: "after", runValidators: true },
 );
 if (!updated) throw new ApiError(404, "EVENT_NOT_FOUND", "That event idea could not be found.");

 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.EVENT_UPDATED,
  targetEntity: "CampusEvent",
  targetId: id,
  targetCohortId: ctx.cohortId,
  summary: `Updated event idea "${updated.title}" (${updated.status}) for ${ctx.cohort.batchLabel}.`,
 });
 if (updated.status === "PENDING_ADMIN" && existing.status !== "PENDING_ADMIN") {
  await notifyAdmins({
   type: "EVENT_IDEA_SUBMITTED",
   title: "New event idea from CR",
   message: `${ctx.actor.name || "A CR"} submitted "${updated.title}" for ${ctx.cohort.batchLabel}.`,
   href: "/admin/content?section=events",
   actorUserId: ctx.actor.id,
   cohortId: ctx.cohortId,
   dedupeKey: `event-idea:${id}:${new Date().getTime()}`,
  });
 }
 res.status(200).json({
  item: eventResponse(updated.toObject() as unknown as WithId<CampusEventShape>),
 });
});

crRouter.delete("/events/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const id = assertValidObjectId(String(req.params.id ?? ""), "event idea id");
 const doc = await CampusEventModel.findById(id);
 if (!doc) throw new ApiError(404, "EVENT_NOT_FOUND", "That event idea could not be found.");
 assertCrEventEditable(doc.toObject() as unknown as WithId<CampusEventShape>, ctx.actor);
 const publicId = doc.coverImage?.publicId ?? null;
 await doc.deleteOne();
 if (publicId) await deleteCloudinaryAsset(publicId);

 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.EVENT_DELETED,
  targetEntity: "CampusEvent",
  targetId: id,
  targetCohortId: ctx.cohortId,
  summary: `Deleted event idea "${doc.title}" (${ctx.cohort.batchLabel}).`,
 });
 res.status(200).json({ success: true, id });
});

crRouter.post(
 "/events/:id/cover",
 requireCloudinary,
 imageUpload.single("image"),
 async (req, res) => {
  const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
  const ctx = await ctxFromRequest(req, res, query.cohortId);
  const id = assertValidObjectId(String(req.params.id ?? ""), "event idea id");
  if (!req.file) throw new ApiError(400, "NO_FILE", "Choose a photo first, then upload.");
  const doc = await CampusEventModel.findById(id);
  if (!doc) throw new ApiError(404, "EVENT_NOT_FOUND", "That event idea could not be found.");
  assertCrEventEditable(doc.toObject() as unknown as WithId<CampusEventShape>, ctx.actor);

  const uploaded = await uploadImage(req.file, eventFolderForType(doc.type));
  const altFromBody = typeof req.body?.altText === "string" ? req.body.altText.trim().slice(0, 300) : "";
  const coverImage = {
   url: uploaded.url,
   publicId: uploaded.publicId,
   altText: altFromBody || doc.coverImage?.altText || doc.title,
  };
  const oldPublicId = doc.coverImage?.publicId;
  let updated;
  try {
   updated = await CampusEventModel.findByIdAndUpdate(
    id,
    { $set: { coverImage } },
    { returnDocument: "after", runValidators: true },
   );
  } catch (error) {
   await deleteCloudinaryAsset(uploaded.publicId);
   throw error;
  }
  if (!updated) {
   await deleteCloudinaryAsset(uploaded.publicId);
   throw new ApiError(404, "EVENT_NOT_FOUND", "That event idea could not be found.");
  }
  if (oldPublicId && oldPublicId !== uploaded.publicId) {
   await deleteCloudinaryAsset(oldPublicId);
  }

  await writeAuditLog({
   actor: ctx.actor,
   action: AUDIT.EVENT_UPDATED,
   targetEntity: "CampusEvent",
   targetId: id,
   targetCohortId: ctx.cohortId,
   summary: `Updated cover photo for event idea "${updated.title}".`,
  });
  res.status(200).json({
   item: eventResponse(updated.toObject() as unknown as WithId<CampusEventShape>),
  });
 },
);

crRouter.delete("/events/:id/cover", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const id = assertValidObjectId(String(req.params.id ?? ""), "event idea id");
 const doc = await CampusEventModel.findById(id);
 if (!doc) throw new ApiError(404, "EVENT_NOT_FOUND", "That event idea could not be found.");
 assertCrEventEditable(doc.toObject() as unknown as WithId<CampusEventShape>, ctx.actor);
 const oldPublicId = doc.coverImage?.publicId ?? null;
 doc.coverImage = null;
 await doc.save();
 if (oldPublicId) await deleteCloudinaryAsset(oldPublicId);

 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.EVENT_UPDATED,
  targetEntity: "CampusEvent",
  targetId: id,
  targetCohortId: ctx.cohortId,
  summary: `Removed cover photo for event idea "${doc.title}".`,
 });
 res.status(200).json({
  item: eventResponse(doc.toObject() as unknown as WithId<CampusEventShape>),
 });
});


/* ------------------------------- Top Results ------------------------------- */

async function findCrTopResult(cohortId: string, id: string) {
 const doc = await TopResultModel.findById(id);
 if (!doc || String(doc.cohortId ?? "") !== cohortId) {
  throw new ApiError(404, "TOP_RESULT_NOT_FOUND", "That top result could not be found for your batch.");
 }
 return doc;
}

crRouter.get("/top-results", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const docs = await TopResultModel.find({ cohortId: ctx.cohortDoc._id })
  .sort({ displayOrder: 1, createdAt: -1 })
  .lean();
 res.status(200).json({
  cohort: ctx.cohort,
  items: docs.map((doc) => serializeTopResult(doc as unknown as WithId<TopResultShape>, { admin: true })),
 });
});

crRouter.post("/top-results", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const parsed = parseOrThrow(topResultCrCreateSchema, req.body ?? {});
 assertTopResultEntryFields(parsed.entryType, parsed.studentName, parsed.title);
 const last = await TopResultModel.findOne({ cohortId: ctx.cohortDoc._id })
  .sort({ displayOrder: -1 })
  .select("displayOrder")
  .lean();
 const displayOrder = (last?.displayOrder ?? -1) + 1;
 const doc = await TopResultModel.create({
  entryType: parsed.entryType,
  studentName: parsed.studentName,
  title: parsed.title,
  department: ctx.cohort.department,
  cohortId: ctx.cohortDoc._id,
  batchLabel: ctx.cohort.batchLabel,
  levelTerm: parsed.levelTerm,
  rankLabel: parsed.rankLabel,
  gpa: parsed.gpa,
  note: parsed.note,
  photo: null,
  visibility: parsed.visibility,
  isActive: true,
  displayOrder,
  postedBy: new Types.ObjectId(ctx.actor.id),
  postedByRole: ctx.actor.role,
 });
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.TOP_RESULT_CREATED,
  targetEntity: "TopResult",
  targetId: String(doc._id),
  targetCohortId: ctx.cohortId,
  summary: `Created top result "${parsed.entryType === "STUDENT" ? parsed.studentName : parsed.title}" for ${ctx.cohort.department} ${ctx.cohort.batchLabel} (${parsed.visibility}).`,
 });
 await notifyDepartmentApprovedMembers(ctx.cohort.department, {
  type: "TOP_RESULT_POSTED",
  title: "New top result posted",
  message: `${parsed.entryType === "STUDENT" ? parsed.studentName : parsed.title} — ${parsed.levelTerm} for ${ctx.cohort.department} ${ctx.cohort.batchLabel}.`,
  href: "/academics",
  actorUserId: ctx.actor.id,
  cohortId: ctx.cohortId,
  dedupeKey: `top-result:${String(doc._id)}`,
 });
 res.status(201).json({
  item: serializeTopResult(doc.toObject() as unknown as WithId<TopResultShape>, { admin: true }),
 });
});

crRouter.patch("/top-results/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const id = assertValidObjectId(String(req.params.id ?? ""), "result id");
 const parsed = parseOrThrow(topResultCrUpdateSchema, req.body ?? {});
 const existing = await findCrTopResult(ctx.cohortId, id);
 const entryType = parsed.entryType ?? existing.entryType;
 const studentName = parsed.studentName ?? existing.studentName;
 const title = parsed.title ?? existing.title;
 assertTopResultEntryFields(entryType, studentName, title);
 const update: Record<string, unknown> = {};
 if (parsed.entryType !== undefined) update.entryType = parsed.entryType;
 if (parsed.studentName !== undefined) update.studentName = parsed.studentName;
 if (parsed.title !== undefined) update.title = parsed.title;
 if (parsed.levelTerm !== undefined) update.levelTerm = parsed.levelTerm;
 if (parsed.rankLabel !== undefined) update.rankLabel = parsed.rankLabel;
 if (parsed.gpa !== undefined) update.gpa = parsed.gpa;
 if (parsed.note !== undefined) update.note = parsed.note;
 if (parsed.visibility !== undefined) update.visibility = parsed.visibility;
 const updated = await TopResultModel.findByIdAndUpdate(
  id,
  { $set: update },
  { new: true, runValidators: true },
 );
 if (!updated) throw new ApiError(404, "TOP_RESULT_NOT_FOUND", "That top result could not be found for your batch.");
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.TOP_RESULT_UPDATED,
  targetEntity: "TopResult",
  targetId: id,
  targetCohortId: ctx.cohortId,
  summary: `Updated top result "${updated.entryType === "STUDENT" ? updated.studentName : updated.title}" for ${ctx.cohort.batchLabel}.`,
 });
 res.status(200).json({
  item: serializeTopResult(updated.toObject() as unknown as WithId<TopResultShape>, { admin: true }),
 });
});

crRouter.delete("/top-results/:id", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const id = assertValidObjectId(String(req.params.id ?? ""), "result id");
 const doc = await findCrTopResult(ctx.cohortId, id);
 const publicId = doc.photo?.publicId ?? null;
 await doc.deleteOne();
 if (publicId) await deleteCloudinaryAsset(publicId);
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.TOP_RESULT_DELETED,
  targetEntity: "TopResult",
  targetId: id,
  targetCohortId: ctx.cohortId,
  summary: `Deleted top result "${doc.entryType === "STUDENT" ? doc.studentName : doc.title}" for ${ctx.cohort.batchLabel}.`,
 });
 res.status(200).json({ success: true, id });
});

crRouter.post(
 "/top-results/:id/photo",
 requireCloudinary,
 imageUpload.single("image"),
 async (req, res) => {
  const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
  const ctx = await ctxFromRequest(req, res, query.cohortId);
  const id = assertValidObjectId(String(req.params.id ?? ""), "result id");
  if (!req.file) throw new ApiError(400, "NO_FILE", "Choose a photo first, then upload.");
  const doc = await findCrTopResult(ctx.cohortId, id);
  const uploaded = await uploadImage(req.file, "results");
  const altFromBody = typeof req.body?.altText === "string" ? req.body.altText.trim().slice(0, 300) : "";
  const photo = {
   url: uploaded.url,
   publicId: uploaded.publicId,
   altText: altFromBody || doc.photo?.altText || (doc.entryType === "STUDENT" ? doc.studentName : doc.title),
  };
  const oldPublicId = doc.photo?.publicId;
  let updated;
  try {
   updated = await TopResultModel.findOneAndUpdate(
    { _id: doc._id, cohortId: ctx.cohortDoc._id },
    { $set: { photo } },
    { new: true, runValidators: true },
   );
  } catch (error) {
   await deleteCloudinaryAsset(uploaded.publicId);
   throw error;
  }
  if (!updated) {
   await deleteCloudinaryAsset(uploaded.publicId);
   throw new ApiError(404, "TOP_RESULT_NOT_FOUND", "That top result could not be found for your batch.");
  }
  if (oldPublicId && oldPublicId !== uploaded.publicId) {
   await deleteCloudinaryAsset(oldPublicId);
  }
  await writeAuditLog({
   actor: ctx.actor,
   action: AUDIT.TOP_RESULT_UPDATED,
   targetEntity: "TopResult",
   targetId: id,
   targetCohortId: ctx.cohortId,
   summary: `Updated photo or result card for "${updated.entryType === "STUDENT" ? updated.studentName : updated.title}".`,
  });
  res.status(200).json({
   item: serializeTopResult(updated.toObject() as unknown as WithId<TopResultShape>, { admin: true }),
  });
 },
);

crRouter.delete("/top-results/:id/photo", async (req, res) => {
 const query = parseOrThrow(portalCohortQuerySchema, req.query ?? {});
 const ctx = await ctxFromRequest(req, res, query.cohortId);
 const id = assertValidObjectId(String(req.params.id ?? ""), "result id");
 const doc = await findCrTopResult(ctx.cohortId, id);
 const oldPublicId = doc.photo?.publicId ?? null;
 doc.photo = null;
 await doc.save();
 if (oldPublicId) await deleteCloudinaryAsset(oldPublicId);
 await writeAuditLog({
  actor: ctx.actor,
  action: AUDIT.TOP_RESULT_UPDATED,
  targetEntity: "TopResult",
  targetId: id,
  targetCohortId: ctx.cohortId,
  summary: `Removed photo or result card for "${doc.entryType === "STUDENT" ? doc.studentName : doc.title}".`,
 });
 res.status(200).json({
  item: serializeTopResult(doc.toObject() as unknown as WithId<TopResultShape>, { admin: true }),
 });
});
