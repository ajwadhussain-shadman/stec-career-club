import { Types } from "mongoose";
import { dayOfWeekForDate } from "./dhakaTime.js";
import { mongoDb } from "./mongo.js";
import {
  NotificationModel,
  categoryForNotificationType,
  type NotificationType,
} from "../models/Notification.js";
import { CohortModel } from "../models/Cohort.js";
import type { StudyResourceShape } from "../models/StudyResource.js";
import type { AnnouncementScope } from "../models/Announcement.js";

const DAY_NAMES = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
] as const;
const DAY_ORDER = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"] as const;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export interface UserLite {
  id: string;
  role: string;
  status: string;
  department: string | null;
  cohortId: string | null;
  name: string;
}

export interface NotificationMessage {
  type: NotificationType;
  title: string;
  message: string;
  href: string;
  actorUserId?: string | null;
  cohortId?: string | null;
  dedupeKey?: string | null;
  dedupeWindowMs?: number;
}

export interface NotifyUsersInput extends NotificationMessage {
  recipientUserIds: Array<string | Types.ObjectId>;
}

function toObjectId(value: string | Types.ObjectId | null | undefined): Types.ObjectId | null {
  if (!value) return null;
  if (value instanceof Types.ObjectId) return value;
  if (typeof value === "string" && /^[a-f\d]{24}$/i.test(value)) {
    return Types.ObjectId.createFromHexString(value);
  }
  return null;
}

function safeHref(href: string): string {
  const trimmed = (href ?? "").trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || /\s/.test(trimmed)) {
    return "/notifications";
  }
  return trimmed;
}

function clip(value: string, max: number): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export function formatShortScheduleDate(date: string): string {
  const dayCode = dayOfWeekForDate(date);
  const dayIndex = DAY_ORDER.indexOf(dayCode);
  const dayName = (DAY_NAMES[dayIndex] ?? "Day").slice(0, 3);
  const [, monthRaw, dayRaw] = date.split("-");
  const monthIndex = Number(monthRaw) - 1;
  const month = MONTHS[monthIndex] ?? "";
  const day = Number(dayRaw);
  return `${dayName}, ${day} ${month}`.trim();
}

/**
 * Creates in-app notifications without ever throwing into a real write flow.
 * Always excludes the actor and de-duplicates by recipient + dedupeKey window.
 */
export async function notifyUsers(input: NotifyUsersInput): Promise<number> {
  try {
    const actorOid = toObjectId(input.actorUserId);
    const uniqueRecipients = new Map<string, Types.ObjectId>();
    for (const raw of input.recipientUserIds ?? []) {
      const oid = toObjectId(raw);
      if (!oid) continue;
      const id = String(oid);
      if (actorOid && actorOid.equals(oid)) continue;
      uniqueRecipients.set(id, oid);
    }
    if (uniqueRecipients.size === 0) return 0;

    let recipients = [...uniqueRecipients.entries()];
    const dedupeKey = input.dedupeKey ? clip(input.dedupeKey, 180) : null;
    if (dedupeKey) {
      const windowMs = input.dedupeWindowMs ?? 5 * 60_000;
      const since = new Date(Date.now() - windowMs);
      const existing = await NotificationModel.find({
        recipientUserId: { $in: recipients.map(([, oid]) => oid) },
        dedupeKey,
        createdAt: { $gte: since },
      })
        .select("recipientUserId")
        .lean();
      const alreadyNotified = new Set(
        existing.map((row) => String(row.recipientUserId)),
      );
      recipients = recipients.filter(([id]) => !alreadyNotified.has(id));
    }
    if (recipients.length === 0) return 0;

    const category = categoryForNotificationType(input.type);
    const docs = recipients.map(([, recipientUserId]) => ({
      recipientUserId,
      type: input.type,
      category,
      title: clip(input.title, 90),
      message: clip(input.message, 220),
      href: safeHref(input.href),
      isRead: false,
      readAt: null,
      actorUserId: actorOid,
      cohortId: toObjectId(input.cohortId),
      dedupeKey,
    }));
    const result = await NotificationModel.insertMany(docs, { ordered: false });
    return result.length;
  } catch {
    return 0;
  }
}

export async function getApprovedStudentsAndCrs(): Promise<UserLite[]> {
  const docs = await mongoDb
    .collection("user")
    .find(
      { role: { $in: ["STUDENT", "CR"] }, status: "APPROVED" },
      { projection: { _id: 1, role: 1, status: 1, department: 1, cohortId: 1, name: 1 } },
    )
    .toArray();
  return docs.map((doc) => ({
    id: String(doc._id),
    role: String(doc.role ?? "STUDENT"),
    status: String(doc.status ?? ""),
    department: doc.department ? String(doc.department) : null,
    cohortId: doc.cohortId ? String(doc.cohortId) : null,
    name: String(doc.name ?? ""),
  }));
}

export async function getApprovedAdmins(): Promise<string[]> {
  const docs = await mongoDb
    .collection("user")
    .find(
      { role: "ADMIN", status: "APPROVED" },
      { projection: { _id: 1 } },
    )
    .toArray();
  return docs.map((doc) => String(doc._id));
}

export async function getCohortCr(
  cohortId: string,
): Promise<{ id: string; name: string } | null> {
  const cohortOid = toObjectId(cohortId);
  if (!cohortOid) return null;
  const cohort = await CohortModel.findById(cohortOid)
    .select("crUserId")
    .lean();
  const crId = cohort?.crUserId ? String(cohort.crUserId) : "";
  const crOid = toObjectId(crId);
  if (!crOid) return null;
  const user = await mongoDb
    .collection("user")
    .findOne(
      { _id: crOid, role: "CR", status: "APPROVED" },
      { projection: { _id: 1, name: 1 } },
    );
  if (!user) return null;
  return { id: String(user._id), name: String(user.name ?? "CR") };
}

export async function getCohortName(cohortId: string): Promise<string> {
  const oid = toObjectId(cohortId);
  if (!oid) return "batch";
  const cohort = await CohortModel.findById(oid)
    .select("department batchLabel")
    .lean();
  return cohort
    ? `${cohort.department} ${cohort.batchLabel}`.trim()
    : "batch";
}

export async function notifyCohortApprovedMembers(
  cohortId: string,
  payload: Omit<NotifyUsersInput, "recipientUserIds">,
): Promise<number> {
  try {
    const members = await getApprovedStudentsAndCrs();
    const recipients = members
      .filter((member) => member.cohortId === cohortId)
      .map((member) => member.id);
    return await notifyUsers({
      ...payload,
      cohortId: payload.cohortId ?? cohortId,
      recipientUserIds: recipients,
    });
  } catch {
    return 0;
  }
}

export async function notifyDepartmentApprovedMembers(
  department: string,
  payload: Omit<NotifyUsersInput, "recipientUserIds">,
): Promise<number> {
  try {
    const members = await getApprovedStudentsAndCrs();
    const recipients = members
      .filter((member) => member.department === department)
      .map((member) => member.id);
    return await notifyUsers({
      ...payload,
      recipientUserIds: recipients,
    });
  } catch {
    return 0;
  }
}

export async function notifyAllApprovedMembers(
  payload: Omit<NotifyUsersInput, "recipientUserIds">,
): Promise<number> {
  try {
    const members = await getApprovedStudentsAndCrs();
    return await notifyUsers({
      ...payload,
      recipientUserIds: members.map((member) => member.id),
    });
  } catch {
    return 0;
  }
}

export async function notifyAdmins(
  payload: Omit<NotifyUsersInput, "recipientUserIds">,
): Promise<number> {
  try {
    const admins = await getApprovedAdmins();
    return await notifyUsers({
      ...payload,
      recipientUserIds: admins,
    });
  } catch {
    return 0;
  }
}

export async function notifyCohortCr(
  cohortId: string,
  payload: Omit<NotifyUsersInput, "recipientUserIds">,
): Promise<number> {
  try {
    const cr = await getCohortCr(cohortId);
    if (!cr) return 0;
    return await notifyUsers({
      ...payload,
      cohortId: payload.cohortId ?? cohortId,
      recipientUserIds: [cr.id],
    });
  } catch {
    return 0;
  }
}

export async function notifyResourceAudience(
  resource: Pick<StudyResourceShape, "cohortId" | "visibility" | "department">,
  payload: Omit<NotifyUsersInput, "recipientUserIds">,
  options: { departmentMatchesAllForCommon?: boolean } = {},
): Promise<number> {
  try {
    const members = await getApprovedStudentsAndCrs();
    const cohortId = String(resource.cohortId);
    const recipients = members
      .filter((member) => {
        if (resource.visibility === "ALL_STUDENTS") return true;
        if (resource.visibility === "DEPARTMENT") {
          if (resource.department === "COMMON" && options.departmentMatchesAllForCommon) return true;
          return member.department === resource.department;
        }
        return member.cohortId === cohortId;
      })
      .map((member) => member.id);
    return await notifyUsers({
      ...payload,
      cohortId: resource.visibility === "COHORT" ? cohortId : payload.cohortId,
      recipientUserIds: recipients,
    });
  } catch {
    return 0;
  }
}

export async function notifyAnnouncementAudience(
  announcement: { scope: AnnouncementScope; cohortId?: string | null; title: string; priority: string },
  actorUserId: string,
): Promise<number> {
  try {
    const title =
      announcement.priority === "URGENT"
        ? `Urgent: ${announcement.title}`
        : announcement.title;
    const payload: Omit<NotifyUsersInput, "recipientUserIds"> = {
      type: "ANNOUNCEMENT_POSTED",
      title,
      message: announcement.scope === "COHORT"
        ? "A new notice was posted for your batch."
        : "A new club notice was posted.",
      href: "/portal/notices",
      actorUserId,
      cohortId: announcement.scope === "COHORT" ? announcement.cohortId ?? null : null,
      dedupeKey: null,
    };
    if (announcement.scope === "COHORT" && announcement.cohortId) {
      return await notifyCohortApprovedMembers(announcement.cohortId, payload);
    }
    return await notifyAllApprovedMembers(payload);
  } catch {
    return 0;
  }
}

export async function notifyApprovalRequest(params: {
  cohortId: string;
  studentName: string;
  summary?: string | null;
  isUpdate: boolean;
  actorUserId?: string | null;
}): Promise<void> {
  try {
    const cr = await getCohortCr(params.cohortId);
    const cohortLabel = await getCohortName(params.cohortId);
    const title = params.isUpdate
      ? "Batch or ID change request"
      : "New student waiting for approval";
    const studentName = params.studentName.trim() || "A student";
    const detail = params.summary?.trim()
      ? `${studentName} — ${params.summary.trim()}`
      : `${studentName} signed up for ${cohortLabel}.`;
    if (cr) {
      await notifyUsers({
        recipientUserIds: [cr.id],
        type: "APPROVAL_REQUESTED",
        title,
        message: detail,
        href: "/cr/students?status=PENDING",
        actorUserId: params.actorUserId,
        cohortId: params.cohortId,
        dedupeKey: null,
      });
    }
    const admins = await getApprovedAdmins();
    const adminMessage = cr
      ? detail
      : `${detail} No CR is assigned to this batch yet.`;
    await notifyUsers({
      recipientUserIds: admins,
      type: "APPROVAL_REQUESTED",
      title,
      message: adminMessage,
      href: "/admin/users?status=PENDING",
      actorUserId: params.actorUserId,
      cohortId: params.cohortId,
      dedupeKey: null,
    });
  } catch {
    // Never break a join/profile update because notifications failed.
  }
}

export async function notifyAdminsOfContactMessage(params: {
  name: string;
  subject?: string;
  messageId?: string;
}): Promise<void> {
  try {
    await notifyAdmins({
      type: "CONTACT_MESSAGE_RECEIVED",
      title: "New message from website visitor",
      message: `${params.name.trim() || "A visitor"}${params.subject?.trim() ? ` — ${params.subject.trim()}` : " sent a message."}`,
      href: "/admin/content?section=messages",
      dedupeKey: params.messageId ? `contact:${params.messageId}` : null,
      dedupeWindowMs: 60_000,
    });
  } catch {
    // safe
  }
}

export async function notifyAdminsOfDonation(params: {
  donorName: string;
  amount: number;
  donationId?: string;
  actorUserId?: string | null;
}): Promise<void> {
  try {
    await notifyAdmins({
      type: "DONATION_SUBMITTED",
      title: "New donation submitted",
      message: `${params.donorName.trim() || "A donor"} submitted BDT ${params.amount.toLocaleString("en-US")}.`,
      href: "/admin/donations",
      actorUserId: params.actorUserId,
      dedupeKey: params.donationId ? `donation:${params.donationId}` : null,
      dedupeWindowMs: 60_000,
    });
  } catch {
    // safe
  }
}

export async function notifyBrokenLink(params: {
  resourceId: string;
  resourceTitle: string;
  resourceKind: string;
  visibility: StudyResourceShape["visibility"];
  cohortId: string;
  actorUserId?: string | null;
}): Promise<void> {
  try {
    const title = "Broken study link reported";
    const message = `${params.resourceKind === "QUESTION" ? "Past question" : "Notes"}: ${params.resourceTitle}`;
    const dedupeKey = `broken-link:${params.resourceId}`;
    const dedupeWindowMs = 60 * 60 * 1000;
    if (params.visibility === "COHORT") {
      const cr = await getCohortCr(params.cohortId);
      if (cr) {
        await notifyUsers({
          recipientUserIds: [cr.id],
          type: "BROKEN_LINK_REPORTED",
          title,
          message,
          href: "/cr/resources",
          actorUserId: params.actorUserId,
          cohortId: params.cohortId,
          dedupeKey,
          dedupeWindowMs,
        });
      }
    }
    await notifyAdmins({
      type: "BROKEN_LINK_REPORTED",
      title,
      message,
      href: "/admin/resources?needsCheck=true",
      actorUserId: params.actorUserId,
      cohortId: params.cohortId,
      dedupeKey,
      dedupeWindowMs,
    });
  } catch {
    // safe
  }
}

/**
 * Reports whether a date's daily schedule exists and what kind of change occurred.
 * Kept in this helper only to avoid circular imports between routine and routes.
 */
export function scheduleNotificationCopy(input: {
  date: string;
  status: "CONFIRMED" | "OFF_DAY";
  existed: boolean;
  previousStatus?: "CONFIRMED" | "OFF_DAY" | null;
  classCount: number;
  offDayReason?: string;
  cohortLabel: string;
}): Pick<NotificationMessage, "type" | "title" | "message" | "href"> {
  const dateLabel = formatShortScheduleDate(input.date);
  const href = `/portal/routine?date=${encodeURIComponent(input.date)}`;
  if (input.status === "OFF_DAY") {
    return {
      type: "SCHEDULE_OFF_DAY",
      title: `Off day marked for ${dateLabel}`,
      message: `${input.cohortLabel} — ${input.offDayReason?.trim() || "No classes are scheduled."}`,
      href,
    };
  }
  if (!input.existed) {
    return {
      type: "SCHEDULE_CONFIRMED",
      title: `Classes confirmed for ${dateLabel}`,
      message: `${input.classCount} class${input.classCount === 1 ? "" : "es"} confirmed for ${input.cohortLabel}.`,
      href,
    };
  }
  return {
    type: "SCHEDULE_UPDATED",
    title: "Class schedule updated",
    message: `${dateLabel} — ${input.classCount} class${input.classCount === 1 ? "" : "es"} for ${input.cohortLabel}.`,
    href,
  };
}

export async function notifyScheduleChange(params: {
  cohortId: string;
  date: string;
  status: "CONFIRMED" | "OFF_DAY";
  existed: boolean;
  previousStatus?: "CONFIRMED" | "OFF_DAY" | null;
  classCount: number;
  offDayReason?: string;
  cohortLabel: string;
  actorUserId: string;
}): Promise<void> {
  try {
    const copy = scheduleNotificationCopy(params);
    await notifyCohortApprovedMembers(params.cohortId, {
      ...copy,
      actorUserId: params.actorUserId,
      cohortId: params.cohortId,
      dedupeKey: `schedule:${params.cohortId}:${params.date}:${copy.type}`,
      dedupeWindowMs: 5 * 60_000,
    });
  } catch {
    // safe
  }
}

export async function notifyScheduleReset(params: {
  cohortId: string;
  date: string;
  cohortLabel: string;
  actorUserId: string;
}): Promise<void> {
  try {
    await notifyCohortApprovedMembers(params.cohortId, {
      type: "SCHEDULE_UPDATED",
      title: "Class schedule updated",
      message: `${formatShortScheduleDate(params.date)} was reset to Not Confirmed for ${params.cohortLabel}.`,
      href: `/portal/routine?date=${encodeURIComponent(params.date)}`,
      actorUserId: params.actorUserId,
      cohortId: params.cohortId,
      dedupeKey: `schedule-reset:${params.cohortId}:${params.date}`,
      dedupeWindowMs: 5 * 60_000,
    });
  } catch {
    // safe
  }
}

export async function notifyGenericRoutineUpdated(params: {
  cohortId: string;
  cohortLabel: string;
  actorUserId: string;
  dedupeKey?: string;
}): Promise<void> {
  try {
    await notifyCohortApprovedMembers(params.cohortId, {
      type: "GENERIC_ROUTINE_UPDATED",
      title: "Official routine updated",
      message: `The official routine reference for ${params.cohortLabel} was updated.`,
      href: "/portal/routine?tab=generic",
      actorUserId: params.actorUserId,
      cohortId: params.cohortId,
      dedupeKey: params.dedupeKey ?? null,
    });
  } catch {
    // safe
  }
}
