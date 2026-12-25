import { Types } from "mongoose";
import {
 addDaysToDateString,
 dayOfWeekForDate,
} from "./dhakaTime.js";
import { idOf, serializeEventPublic, serializeAnnouncement, toIso } from "./cms.js";
import { parseDriveUrl } from "./drive.js";
import { ApiError, isValidObjectId } from "./http.js";
import { mongoDb } from "./mongo.js";
import { CohortModel, DEPARTMENTS, type CohortShape, type Department } from "../models/Cohort.js";
import { CampusEventModel, type CampusEventShape } from "../models/Event.js";
import { RoutineSlotModel, DAYS, type DayOfWeek, type RoutineSlotShape, type SlotType } from "../models/RoutineSlot.js";
import { ScheduleOverrideModel, type OverrideType, type ScheduleOverrideShape } from "../models/ScheduleOverride.js";
import type { StudyResourceShape } from "../models/StudyResource.js";
import { AnnouncementModel, type AnnouncementShape } from "../models/Announcement.js";
import { deriveScheduleState } from "./cms.js";
import type { PortalUser } from "../middleware/requirePortalUser.js";

type WithId<T> = T & { _id: Types.ObjectId };

export const PORTAL_DAY_INDEX: Record<DayOfWeek, number> = Object.fromEntries(
 DAYS.map((day, index) => [day, index]),
) as Record<DayOfWeek, number>;

export interface PortalCohortContact {
 name: string;
 email: string;
}

export interface PortalCohortView {
 id: string;
 department: Department;
 batchNumber: number;
 batchLabel: string;
 session: string;
 activeLevelTerm: string;
 isActive: boolean;
 cr: PortalCohortContact | null;
}

export interface PortalContext {
 user: PortalUser;
 cohortDoc: WithId<CohortShape> | null;
 cohort: PortalCohortView | null;
 cohortId: string | null;
 department: Department | null;
}

export interface PortalProfileView {
 id: string;
 name: string;
 email: string;
 image: string | null;
 role: string;
 status: string;
 phone: string;
 studentId: string;
 department: string | null;
 batchLabel: string | null;
 cohortId: string | null;
 isClubMember: boolean;
}

export type PortalMergedStatus =
 | "REGULAR"
 | "CANCELLED"
 | "ROOM_SWAP"
 | "RESCHEDULED"
 | "EXTRA_CLASS";

export interface PortalMergedClass {
 id: string;
 slotId: string | null;
 overrideId: string | null;
 date: string;
 dayOfWeek: DayOfWeek;
 startTime: string;
 endTime: string;
 originalStartTime: string | null;
 originalEndTime: string | null;
 courseCode: string;
 courseTitle: string;
 type: SlotType | null;
 room: string;
 originalRoom: string | null;
 teacher: string;
 note: string;
 status: PortalMergedStatus;
 reason: string;
}

export type PortalDayState = "OFF_DAY" | "SCHEDULED" | "EMPTY";

export interface PortalMergedDay {
 date: string;
 dayOfWeek: DayOfWeek;
 state: PortalDayState;
 offDayReason: string | null;
 classes: PortalMergedClass[];
}

export interface PortalSlotView {
 id: string;
 dayOfWeek: DayOfWeek;
 startTime: string;
 endTime: string;
 courseCode: string;
 courseTitle: string;
 type: SlotType;
 room: string;
 teacher: string;
 note: string;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface PortalOverrideView {
 id: string;
 date: string;
 overrideType: OverrideType;
 targetSlotId: string | null;
 startTime: string | null;
 endTime: string | null;
 courseCode: string;
 courseTitle: string;
 type: SlotType | null;
 room: string;
 teacher: string;
 reason: string;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface PortalResourceView {
 id: string;
 kind: StudyResourceShape["kind"];
 title: string;
 description: string;
 department: StudyResourceShape["department"];
 levelTerm: string;
 courseCode: string;
 courseTitle: string;
 examType: StudyResourceShape["examType"];
 examYear: number | null;
 batchLabel: string;
 driveUrl: string;
 driveType: StudyResourceShape["driveType"];
 driveId: string;
 resourceKey: string | null;
 embedUrl: string | null;
 openUrl: string;
 downloadUrl: string | null;
 visibility: StudyResourceShape["visibility"];
 brokenReportCount: number;
 needsCheck: boolean;
 createdAt: string | null;
 updatedAt: string | null;
}

export function serializePortalCohort(
 cohort: WithId<CohortShape> | null,
 cr: PortalCohortContact | null,
): PortalCohortView | null {
 if (!cohort) return null;
 return {
  id: String(cohort._id),
  department: cohort.department,
  batchNumber: cohort.batchNumber,
  batchLabel: cohort.batchLabel,
  session: cohort.session,
  activeLevelTerm: cohort.activeLevelTerm,
  isActive: cohort.isActive,
  cr,
 };
}

async function loadCrContact(crUserId: string | null | undefined): Promise<PortalCohortContact | null> {
 if (!crUserId || !isValidObjectId(crUserId)) return null;
 const cr = await mongoDb
  .collection<{ name?: string | null; email?: string | null }>("user")
  .findOne(
   { _id: new Types.ObjectId(crUserId) },
   { projection: { name: 1, email: 1 } },
  );
 if (!cr) return null;
 const name = String(cr.name ?? "").trim();
 const email = String(cr.email ?? "").trim();
 if (!name && !email) return null;
 return { name, email };
}

/**
 * Resolves the cohort for a portal request. STUDENT and CR always use the
 * cohort saved on their own user record. ADMIN may optionally pass a cohortId
 * preview query; otherwise their own assignment (if any) is used.
 */
export async function resolvePortalContext(
 user: PortalUser,
 requestedCohortId?: string,
): Promise<PortalContext> {
 let cohortDoc: WithId<CohortShape> | null = null;
 let sourceCohortId: string | null = null;

 if (user.role === "ADMIN") {
  if (requestedCohortId) {
   if (!isValidObjectId(requestedCohortId)) {
    throw new ApiError(400, "VALIDATION_ERROR", "That batch id is not valid.");
   }
   sourceCohortId = requestedCohortId;
  } else if (user.cohortId) {
   sourceCohortId = user.cohortId;
  }
 } else {
  sourceCohortId = user.cohortId;
 }

 if (sourceCohortId && isValidObjectId(sourceCohortId)) {
  const doc = await CohortModel.findById(sourceCohortId).lean();
  if (doc) {
   cohortDoc = doc as unknown as WithId<CohortShape>;
  } else if (user.role === "ADMIN" && requestedCohortId) {
   throw new ApiError(404, "COHORT_NOT_FOUND", "That batch could not be found.");
  }
 }

 const cr = cohortDoc ? await loadCrContact(cohortDoc.crUserId) : null;
 const cohort = serializePortalCohort(cohortDoc, cr);
 const department =
  cohortDoc?.department ??
  (user.department && (DEPARTMENTS as readonly string[]).includes(user.department)
   ? (user.department as Department)
   : null);

 return {
  user,
  cohortDoc,
  cohort,
  cohortId: cohort?.id ?? null,
  department,
 };
}

export function serializePortalProfile(
 user: PortalUser,
 ctx: PortalContext,
): PortalProfileView {
 return {
  id: user.id,
  name: user.name,
  email: user.email,
  image: user.image,
  role: user.role,
  status: user.status,
  phone: user.phone ?? "",
  studentId: user.studentId ?? "",
  department: ctx.cohort?.department ?? ctx.department ?? null,
  batchLabel: ctx.cohort?.batchLabel ?? user.batchLabel ?? null,
  cohortId: ctx.cohort?.id ?? null,
  isClubMember: true,
 };
}

/* ------------------------------ Routine merge ----------------------------- */

export function serializePortalSlot(doc: WithId<RoutineSlotShape>): PortalSlotView {
 return {
  id: String(doc._id),
  dayOfWeek: doc.dayOfWeek,
  startTime: doc.startTime,
  endTime: doc.endTime,
  courseCode: doc.courseCode,
  courseTitle: doc.courseTitle,
  type: doc.type,
  room: doc.room,
  teacher: doc.teacher,
  note: doc.note,
  createdAt: toIso(doc.createdAt),
  updatedAt: toIso(doc.updatedAt),
 };
}

export function serializePortalOverride(doc: WithId<ScheduleOverrideShape>): PortalOverrideView {
 return {
  id: String(doc._id),
  date: doc.date,
  overrideType: doc.overrideType,
  targetSlotId: doc.targetSlotId ? String(doc.targetSlotId) : null,
  startTime: doc.startTime,
  endTime: doc.endTime,
  courseCode: doc.courseCode,
  courseTitle: doc.courseTitle,
  type: doc.type,
  room: doc.room,
  teacher: doc.teacher,
  reason: doc.reason,
  createdAt: toIso(doc.createdAt),
  updatedAt: toIso(doc.updatedAt),
 };
}

function combineReasons(first: string, second: string): string {
 const a = first.trim();
 const b = second.trim();
 if (!a) return b;
 if (!b || a === b) return a;
 return `${a} — ${b}`;
}

/**
 * Merges one date's regular slots with its overrides using the same rules as
 * the Admin routine preview/WhatsApp copy flow.
 */
export function mergeDaySchedule(
 date: string,
 regularSlots: WithId<RoutineSlotShape>[],
 dayOverrides: WithId<ScheduleOverrideShape>[],
): PortalMergedDay {
 const dayOfWeek = dayOfWeekForDate(date);
 const offDay = dayOverrides.find((item) => item.overrideType === "OFF_DAY");
 if (offDay) {
  return {
   date,
   dayOfWeek,
   state: "OFF_DAY",
   offDayReason: offDay.reason,
   classes: [],
  };
 }

 const sortedSlots = [...regularSlots].sort(
  (a, b) => a.startTime.localeCompare(b.startTime) || a.courseCode.localeCompare(b.courseCode),
 );
 const classes: PortalMergedClass[] = [];

 for (const slot of sortedSlots) {
  const slotId = String(slot._id);
  const applies = dayOverrides.filter(
   (item) => item.targetSlotId && String(item.targetSlotId) === slotId,
  );
  const cancelled = applies.find((item) => item.overrideType === "CANCELLED");
  if (cancelled) {
   classes.push({
    id: slotId,
    slotId,
    overrideId: String(cancelled._id),
    date,
    dayOfWeek: slot.dayOfWeek,
    startTime: slot.startTime,
    endTime: slot.endTime,
    originalStartTime: null,
    originalEndTime: null,
    courseCode: slot.courseCode,
    courseTitle: slot.courseTitle,
    type: slot.type,
    room: slot.room,
    originalRoom: null,
    teacher: slot.teacher,
    note: slot.note,
    status: "CANCELLED",
    reason: cancelled.reason,
   });
   continue;
  }

  const reschedule = applies.find((item) => item.overrideType === "RESCHEDULED");
  const swap = applies.find((item) => item.overrideType === "ROOM_SWAP");

  let status: PortalMergedStatus = "REGULAR";
  let startTime = slot.startTime;
  let endTime = slot.endTime;
  let originalStartTime: string | null = null;
  let originalEndTime: string | null = null;
  let room = slot.room;
  let originalRoom: string | null = null;
  let teacher = slot.teacher;
  let reason = "";
  let overrideId: string | null = null;

  if (reschedule) {
   status = "RESCHEDULED";
   overrideId = String(reschedule._id);
   startTime = reschedule.startTime || slot.startTime;
   endTime = reschedule.endTime || slot.endTime;
   originalStartTime = slot.startTime;
   originalEndTime = slot.endTime;
   reason = reschedule.reason;
   if (reschedule.room && reschedule.room !== room) {
    originalRoom = room;
    room = reschedule.room;
   }
   if (reschedule.teacher) teacher = reschedule.teacher;
  }

  if (swap) {
   if (!reschedule) {
    status = "ROOM_SWAP";
    overrideId = String(swap._id);
   }
   if (swap.room) {
    if (!originalRoom && swap.room !== room) originalRoom = room;
    room = swap.room;
   }
   if (swap.teacher) teacher = swap.teacher;
   reason = combineReasons(reason, swap.reason);
  }

  classes.push({
   id: slotId,
   slotId,
   overrideId,
   date,
   dayOfWeek: slot.dayOfWeek,
   startTime,
   endTime,
   originalStartTime,
   originalEndTime,
   courseCode: slot.courseCode,
   courseTitle: slot.courseTitle,
   type: slot.type,
   room,
   originalRoom,
   teacher,
   note: slot.note,
   status,
   reason,
  });
 }

 const extras = dayOverrides
  .filter((item) => item.overrideType === "EXTRA_CLASS")
  .sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));
 for (const extra of extras) {
  classes.push({
   id: String(extra._id),
   slotId: null,
   overrideId: String(extra._id),
   date,
   dayOfWeek: extra.date === date ? dayOfWeek : dayOfWeekForDate(extra.date),
   startTime: extra.startTime ?? "",
   endTime: extra.endTime ?? "",
   originalStartTime: null,
   originalEndTime: null,
   courseCode: extra.courseCode,
   courseTitle: extra.courseTitle,
   type: extra.type,
   room: extra.room,
   originalRoom: null,
   teacher: extra.teacher,
   note: "",
   status: "EXTRA_CLASS",
   reason: extra.reason,
  });
 }

 classes.sort(
  (a, b) =>
   a.startTime.localeCompare(b.startTime) ||
   Number(a.status === "EXTRA_CLASS") - Number(b.status === "EXTRA_CLASS") ||
   a.courseCode.localeCompare(b.courseCode),
 );

 const state: PortalDayState =
  regularSlots.length > 0 || dayOverrides.length > 0 ? "SCHEDULED" : "EMPTY";

 return { date, dayOfWeek, state, offDayReason: null, classes };
}

export function startOfDhakaWeek(date: string): string {
 const index = PORTAL_DAY_INDEX[dayOfWeekForDate(date)] ?? 0;
 return addDaysToDateString(date, -index);
}

export function weekDates(weekStart: string): string[] {
 return DAYS.map((_, index) => addDaysToDateString(weekStart, index));
}

export async function loadPortalSchedule(
 ctx: Pick<PortalContext, "cohortDoc">,
 weekStart: string,
): Promise<{
 days: Array<PortalMergedDay & { overrides: PortalOverrideView[] }>;
 regularSlots: PortalSlotView[];
 overrides: PortalOverrideView[];
}> {
 const dates = weekDates(weekStart);
 const weekEnd = dates[dates.length - 1] ?? weekStart;

 if (!ctx.cohortDoc) {
  return {
   days: dates.map((date) => ({ ...mergeDaySchedule(date, [], []), overrides: [] })),
   regularSlots: [],
   overrides: [],
  };
 }

 const [slotDocs, overrideDocs] = await Promise.all([
  RoutineSlotModel.find({ cohortId: ctx.cohortDoc._id }).lean(),
  ScheduleOverrideModel.find({
   cohortId: ctx.cohortDoc._id,
   date: { $gte: weekStart, $lte: weekEnd },
  }).sort({ date: 1, createdAt: 1 }).lean(),
 ]);

 const slots = (slotDocs as unknown as WithId<RoutineSlotShape>[]).sort(
  (a, b) =>
   (PORTAL_DAY_INDEX[a.dayOfWeek] ?? 0) - (PORTAL_DAY_INDEX[b.dayOfWeek] ?? 0) ||
   a.startTime.localeCompare(b.startTime) ||
   a.courseCode.localeCompare(b.courseCode),
 );
 const overrides = overrideDocs as unknown as WithId<ScheduleOverrideShape>[];

 const days = dates.map((date) => {
  const day = dayOfWeekForDate(date);
  const daySlots = slots.filter((slot) => slot.dayOfWeek === day);
  const dayOverrides = overrides
   .filter((item) => item.date === date)
   .sort(
    (a, b) =>
     (a.createdAt ? new Date(a.createdAt).getTime() : 0) -
     (b.createdAt ? new Date(b.createdAt).getTime() : 0),
   );
  return {
   ...mergeDaySchedule(date, daySlots, dayOverrides),
   overrides: dayOverrides.map(serializePortalOverride),
  };
 });

 return {
  days,
  regularSlots: slots.map(serializePortalSlot),
  overrides: overrides.map(serializePortalOverride),
 };
}

/* --------------------------- Visibility helpers --------------------------- */

export function resourceVisibilityOr(ctx: Pick<PortalContext, "cohortId" | "department">): Record<string, unknown>[] {
 const or: Record<string, unknown>[] = [{ visibility: "ALL_STUDENTS" }];
 if (ctx.department) or.push({ visibility: "DEPARTMENT", department: ctx.department });
 if (ctx.cohortId) {
  or.push({ visibility: "COHORT", cohortId: new Types.ObjectId(ctx.cohortId) });
 }
 return or;
}

export function isResourceVisible(
 resource: Pick<StudyResourceShape, "visibility" | "department" | "cohortId">,
 ctx: Pick<PortalContext, "cohortId" | "department">,
): boolean {
 if (resource.visibility === "ALL_STUDENTS") return true;
 if (resource.visibility === "DEPARTMENT") {
  return Boolean(ctx.department && resource.department === ctx.department);
 }
 if (resource.visibility === "COHORT") {
  return Boolean(ctx.cohortId && String(resource.cohortId) === ctx.cohortId);
 }
 return false;
}

export function serializePortalResource(doc: WithId<StudyResourceShape>): PortalResourceView {
 let links: { embedUrl: string | null; openUrl: string; downloadUrl: string | null } = {
  embedUrl: null,
  openUrl: doc.driveUrl,
  downloadUrl: null,
 };
 try {
  const parsed = parseDriveUrl(doc.driveUrl);
  links = {
   embedUrl: parsed.embedUrl,
   openUrl: parsed.openUrl,
   downloadUrl: parsed.downloadUrl,
  };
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
  visibility: doc.visibility,
  brokenReportCount: doc.brokenReportCount,
  needsCheck: doc.needsCheck,
  createdAt: toIso(doc.createdAt),
  updatedAt: toIso(doc.updatedAt),
 };
}

export function announcementScopeOr(ctx: Pick<PortalContext, "cohortId">): Record<string, unknown>[] {
 const or: Record<string, unknown>[] = [{ scope: "PUBLIC" }, { scope: "ALL_STUDENTS" }];
 if (ctx.cohortId) {
  or.push({ scope: "COHORT", cohortId: new Types.ObjectId(ctx.cohortId) });
 }
 return or;
}

export function activeAnnouncementFilter(ctx: Pick<PortalContext, "cohortId">): Record<string, unknown> {
 return {
  $and: [
   { $or: announcementScopeOr(ctx) },
   { $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] },
  ],
 };
}

export function portalEventFilter(): Record<string, unknown> {
 return {
  status: "PUBLISHED",
  visibility: { $in: ["PUBLIC", "STUDENTS_ONLY"] },
 };
}

export async function loadVisibleAnnouncements(
 ctx: Pick<PortalContext, "cohortId">,
): Promise<WithId<AnnouncementShape>[]> {
 const docs = await AnnouncementModel.find(activeAnnouncementFilter(ctx))
  .sort({ createdAt: -1 })
  .lean();
 const items = docs as unknown as WithId<AnnouncementShape>[];
 return items.sort((a, b) => {
  const aUrgent = a.priority === "URGENT" ? 0 : 1;
  const bUrgent = b.priority === "URGENT" ? 0 : 1;
  if (aUrgent !== bUrgent) return aUrgent - bUrgent;
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
 });
}

export async function loadUpcomingEvents(limit?: number) {
 const docs = await CampusEventModel.find(portalEventFilter())
  .sort({ order: 1, date: 1, startTime: 1 })
  .lean();
 const nowMs = Date.now();
 const upcoming = (docs as unknown as WithId<CampusEventShape>[])
  .filter((doc) => deriveScheduleState(doc, nowMs) !== "past")
  .sort(
   (a, b) =>
    `${a.date}T${a.startTime || "00:00"}`.localeCompare(`${b.date}T${b.startTime || "00:00"}`) ||
    a.order - b.order,
  );
 return typeof limit === "number"
  ? upcoming.slice(0, limit).map(serializePortalEvent)
  : upcoming.map(serializePortalEvent);
}

export async function loadTodayEvents(date: string) {
 const docs = await CampusEventModel.find({
  ...portalEventFilter(),
  $or: [
   { date, endDate: null },
   { date: { $lte: date }, endDate: { $gte: date } },
  ],
 })
  .sort({ startTime: 1, order: 1 })
  .lean();
 return (docs as unknown as WithId<CampusEventShape>[]).map((doc) =>
  serializePortalEvent(doc),
 );
}

export function serializePortalAnnouncement(doc: WithId<AnnouncementShape>) {
 return serializeAnnouncement(doc);
}

export function serializePortalEvent(doc: WithId<CampusEventShape>) {
 return { ...serializeEventPublic(doc), visibility: doc.visibility };
}
