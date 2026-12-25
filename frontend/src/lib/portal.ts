import { DHAKA_TIME_ZONE } from "@/config/site";
import { dayOfWeekForDate } from "@/lib/dhakaTime";
import type {
 PortalAnnouncement,
 PortalCohort,
 PortalDayOfWeek,
 PortalDayState,
 PortalMergedStatus,
 PortalMergedClass,
 PortalSlotType,
} from "@/types/portal";

export const PORTAL_DAYS: PortalDayOfWeek[] = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"];

export const DAY_LABEL_FULL: Record<PortalDayOfWeek, string> = {
 SAT: "Saturday",
 SUN: "Sunday",
 MON: "Monday",
 TUE: "Tuesday",
 WED: "Wednesday",
 THU: "Thursday",
 FRI: "Friday",
};

export const DEPARTMENT_LABEL: Record<string, string> = {
 YARN: "Yarn Engineering",
 FABRIC: "Fabric Engineering",
 WET_PROCESS: "Wet Process Engineering",
 APPAREL: "Apparel Engineering",
 COMMON: "Common",
};

export const SLOT_TYPE_LABEL: Record<PortalSlotType, string> = {
 THEORY: "Theory Class",
 LAB: "Lab Class",
 SEMINAR: "Seminar",
 TUTORIAL: "Tutorial",
 OTHER: "Other",
};

export const ROLE_LABEL: Record<string, string> = {
 STUDENT: "Student",
 CR: "Class Representative",
 ADMIN: "Administrator",
};

export const CLASS_STATUS_LABEL: Record<PortalMergedStatus, string> = {
 REGULAR: "",
 CANCELLED: "Cancelled",
 ROOM_SWAP: "Room Change",
 RESCHEDULED: "Rescheduled",
 EXTRA_CLASS: "Extra Class",
};

export const CLASS_STATUS_TONE: Record<PortalMergedStatus, string> = {
 REGULAR: "",
 CANCELLED: "bg-claret/10 text-claret",
 ROOM_SWAP: "bg-amber-50 text-amber-800",
 RESCHEDULED: "bg-accent-soft text-navy",
 EXTRA_CLASS: "bg-emerald-50 text-emerald-800",
};

export const DAY_STATE_LABEL: Record<PortalDayState, string> = {
 OFF_DAY: "Day Off",
 SCHEDULED: "Classes Running",
 EMPTY: "No Classes",
};

export const DAY_STATE_TONE: Record<PortalDayState, string> = {
 OFF_DAY: "bg-claret/10 text-claret",
 SCHEDULED: "bg-emerald-50 text-emerald-800",
 EMPTY: "bg-surface text-ink-muted",
};

export const ANNOUNCEMENT_SCOPE_LABEL: Record<string, string> = {
 COHORT: "For your batch",
 ALL_STUDENTS: "For all students",
 PUBLIC: "For everyone",
};

export function departmentLabel(value: string | null | undefined): string {
 if (!value) return "";
 return DEPARTMENT_LABEL[value] ?? value;
}

export function cohortLine(cohort: PortalCohort | null): string {
 if (!cohort) return "No batch assigned yet";
 const department = departmentLabel(cohort.department);
 const parts = [department, cohort.batchLabel];
 if (cohort.activeLevelTerm.trim()) parts.push(cohort.activeLevelTerm.trim());
 return parts.filter(Boolean).join(" — ");
}

/** Adds the admin preview cohortId from the current URL to portal API paths. */
export function portalApiPath(path: string): string {
 if (typeof window === "undefined") return path;
 const cohortId = new URLSearchParams(window.location.search).get("cohortId") ?? "";
 if (!/^[a-f\d]{24}$/i.test(cohortId)) return path;
 return `${path}${path.includes("?") ? "&" : "?"}cohortId=${encodeURIComponent(cohortId)}`;
}

export function formatPortalTime(time: string | null | undefined): string {
 if (!time) return "";
 const [hoursRaw, minutesRaw] = time.split(":");
 const hours = Number(hoursRaw);
 const minutes = Number(minutesRaw);
 if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
 const period = hours >= 12 ? "PM" : "AM";
 const hour12 = hours % 12 || 12;
 return `${String(hour12).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function formatPortalTimeRange(
 start: string | null | undefined,
 end: string | null | undefined,
): string {
 const from = formatPortalTime(start);
 const to = formatPortalTime(end);
 if (from && to) return `${from} – ${to}`;
 return from || to || "";
}

const portalDateFormatter = new Intl.DateTimeFormat("en-GB", {
 timeZone: DHAKA_TIME_ZONE,
 day: "2-digit",
 month: "short",
 year: "numeric",
});

export function formatPortalDate(date: string | null | undefined): string {
 if (!date) return "";
 const parsed = new Date(`${date}T00:00:00+06:00`);
 if (Number.isNaN(parsed.getTime())) return date;
 return portalDateFormatter.format(parsed);
}

export function formatPortalDateWithDay(date: string): string {
 return `${DAY_LABEL_FULL[dayOfWeekForDate(date)]} — ${formatPortalDate(date)}`;
}

export function shiftDateString(date: string, days: number): string {
 const parsed = new Date(`${date}T00:00:00.000Z`);
 parsed.setUTCDate(parsed.getUTCDate() + days);
 return parsed.toISOString().slice(0, 10);
}

export function startOfDhakaWeek(date: string): string {
 const day = dayOfWeekForDate(date);
 const index = PORTAL_DAYS.indexOf(day);
 return shiftDateString(date, -(index < 0 ? 0 : index));
}

export function classTypeLabel(type: PortalSlotType | null): string {
 return type ? SLOT_TYPE_LABEL[type] ?? "Class" : "Class";
}

export function classChangeDetail(item: PortalMergedClass): string {
 const parts: string[] = [];
 if (item.status === "CANCELLED") {
  parts.push(item.reason ? `Reason: ${item.reason}` : "This class will not meet.");
 } else if (item.status === "RESCHEDULED") {
  if (item.originalStartTime && item.originalEndTime) {
   parts.push(
    `Moved from ${formatPortalTimeRange(item.originalStartTime, item.originalEndTime)}.`,
   );
  }
  if (item.originalRoom && item.room) {
   parts.push(`Room changed from ${item.originalRoom} to ${item.room}.`);
  }
  if (item.reason) parts.push(item.reason);
 } else if (item.status === "ROOM_SWAP") {
  if (item.originalRoom && item.room) {
   parts.push(`Room changed from ${item.originalRoom} to ${item.room}.`);
  }
  if (item.reason) parts.push(item.reason);
 } else if (item.status === "EXTRA_CLASS") {
  parts.push(item.reason || "Added for this day.");
 } else if (item.reason) {
  parts.push(item.reason);
 }
 return parts.join(" ");
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
 try {
  await navigator.clipboard.writeText(text);
  return true;
 } catch {
  return false;
 }
}

export function announcementSortUrgentFirst(
 items: PortalAnnouncement[],
): PortalAnnouncement[] {
 return [...items].sort((a, b) => {
  const aUrgent = a.priority === "URGENT" ? 0 : 1;
  const bUrgent = b.priority === "URGENT" ? 0 : 1;
  if (aUrgent !== bUrgent) return aUrgent - bUrgent;
  return new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime();
 });
}
