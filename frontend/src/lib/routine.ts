import { formatDhakaStamp, formatDhakaTime, dayOfWeekForDate } from "@/lib/dhakaTime";
import {
 DAY_LABEL_FULL,
 PORTAL_DAYS,
 departmentLabel,
 formatPortalDate,
 formatPortalTimeRange,
} from "@/lib/portal";
import type {
 DailyClassStatus,
 DailyScheduleStatus,
 RoutineDayOfWeek,
} from "@/types/routine";

export const DEFAULT_GENERIC_ROUTINE_NOTE =
 "Reference only — teachers often don't follow this routine. Always check Confirmed Classes for the real schedule.";

export const GENERIC_ROUTINE_DRIVE_TIP =
 "Set sharing to “Anyone with the link can view” so students can open it.";

export const SCHEDULE_STATUS_LABEL: Record<DailyScheduleStatus, string> = {
 NOT_CONFIRMED: "Not Confirmed Yet",
 CONFIRMED: "Confirmed",
 OFF_DAY: "Off Day",
};

export const SCHEDULE_STATUS_COMPACT_LABEL: Record<DailyScheduleStatus, string> = {
 NOT_CONFIRMED: "Not Posted",
 CONFIRMED: "Confirmed",
 OFF_DAY: "Off Day",
};

export const SCHEDULE_STATUS_TONE: Record<DailyScheduleStatus, string> = {
 NOT_CONFIRMED: "bg-surface text-ink-muted",
 CONFIRMED: "bg-emerald-50 text-emerald-800",
 OFF_DAY: "bg-claret/10 text-claret",
};

export const DAILY_CLASS_STATUS_LABEL: Record<DailyClassStatus, string> = {
 SCHEDULED: "On Schedule",
 CANCELLED: "Cancelled",
 ROOM_CHANGED: "Room Changed",
 RESCHEDULED: "Rescheduled",
 EXTRA_CLASS: "Extra Class",
};

export const DAILY_CLASS_STATUS_TONE: Record<DailyClassStatus, string> = {
 SCHEDULED: "",
 CANCELLED: "bg-claret/10 text-claret",
 ROOM_CHANGED: "bg-amber-50 text-amber-800",
 RESCHEDULED: "bg-accent-soft text-navy",
 EXTRA_CLASS: "bg-emerald-50 text-emerald-800",
};

export const DAILY_CLASS_STATUS_OPTIONS: Array<{
 value: DailyClassStatus;
 label: string;
}> = [
 { value: "SCHEDULED", label: "On Schedule" },
 { value: "CANCELLED", label: "Cancelled" },
 { value: "ROOM_CHANGED", label: "Room Changed" },
 { value: "RESCHEDULED", label: "Rescheduled" },
 { value: "EXTRA_CLASS", label: "Extra Class" },
];

export function formatPortalDayLong(date: string): string {
 const day = dayOfWeekForDate(date);
 return `${DAY_LABEL_FULL[day]}, ${formatPortalDate(date)}`;
}

export function formatDayUpdatedStamp(
 publishedAt: string | null | undefined,
 updatedByName?: string,
 updatedByRole?: "CR" | "ADMIN" | null,
): string {
 if (!publishedAt) return "";
 const role = updatedByRole === "ADMIN" ? "Admin" : "CR";
 const name = updatedByName?.trim();
 return `Last updated: ${formatDhakaStamp(publishedAt)} by ${role}${name ? ` (${name})` : ""}`;
}

export interface DailyCopyClassInput {
 id?: string;
 courseCode?: string;
 courseName: string;
 teacherName?: string;
 room?: string;
 startTime: string;
 endTime: string;
 note?: string;
 classStatus: DailyClassStatus;
}

export interface DailyCopyInput {
 cohort: {
  department: string;
  batchLabel: string;
  activeLevelTerm?: string | null;
 } | null;
 date: string;
 status: DailyScheduleStatus;
 classes: DailyCopyClassInput[];
 offDayReason?: string;
 generalNote?: string;
 publishedAt?: string | null;
 updatedByName?: string;
 updatedByRole?: "CR" | "ADMIN" | null;
 updatedAt?: string | null;
}

export function buildDailyDayCopyText(input: DailyCopyInput): string {
 const cohort = input.cohort;
 const lines: string[] = [];
 lines.push(
  cohort
   ? `Career Club STEC (CCS) — ${departmentLabel(cohort.department)} — ${cohort.batchLabel}${
      cohort.activeLevelTerm?.trim() ? ` — ${cohort.activeLevelTerm.trim()}` : ""
     }`
   : "Career Club STEC (CCS)",
 );
 lines.push(
  `${DAY_LABEL_FULL[dayOfWeekForDate(input.date)]} — ${formatPortalDate(input.date)}`,
 );

 if (input.status === "NOT_CONFIRMED") {
  lines.push("Schedule not confirmed yet.");
  lines.push("", "— Career Club STEC (CCS)");
  return lines.join("\n");
 }

 if (input.status === "OFF_DAY") {
  lines.push(
   `No classes — Off Day${input.offDayReason?.trim() ? ` (${input.offDayReason.trim()})` : ""}`,
  );
  if (input.generalNote?.trim()) lines.push(`Note: ${input.generalNote.trim()}`);
  lines.push("", "— Career Club STEC (CCS)");
  return lines.join("\n");
 }

 const stamp = input.publishedAt ?? input.updatedAt ?? null;
 if (stamp) {
  const role = input.updatedByRole === "ADMIN" ? "Admin" : "CR";
  const name = input.updatedByName?.trim();
  lines.push(
   `Updated by ${role}${name ? ` (${name})` : ""} at ${formatDhakaTime(stamp)}`,
  );
 }

 const sorted = [...input.classes]
  .map((item, index) => ({ item, index }))
  .sort(
   (a, b) =>
    a.item.startTime.localeCompare(b.item.startTime) || a.index - b.index,
  );

 if (sorted.length === 0) {
  lines.push("No classes listed.");
 } else {
  sorted.forEach(({ item }, index) => {
   const time = formatPortalTimeRange(item.startTime, item.endTime);
   const course = `${item.courseName.trim()}${item.courseCode?.trim() ? ` (${item.courseCode.trim().toUpperCase()})` : ""}`;
   const parts = [`${index + 1}. ${time} — ${course}`];
   if (item.room?.trim()) parts.push(`Room ${item.room.trim()}`);
   if (item.teacherName?.trim()) parts.push(item.teacherName.trim());
   if (item.note?.trim()) parts.push(`Note: ${item.note.trim()}`);
   const line = parts.join(" — ");
   const tag =
    item.classStatus === "CANCELLED"
     ? " [CANCELLED]"
     : item.classStatus === "ROOM_CHANGED"
      ? " [ROOM CHANGED]"
      : item.classStatus === "RESCHEDULED"
       ? " [RESCHEDULED]"
       : item.classStatus === "EXTRA_CLASS"
        ? " [EXTRA CLASS]"
        : "";
   lines.push(`${line}${tag}`);
  });
 }

 if (input.generalNote?.trim()) lines.push(`Note: ${input.generalNote.trim()}`);
 lines.push("", "— Career Club STEC (CCS)");
 return lines.join("\n");
}

export function dayStatusLabel(status: DailyScheduleStatus): string {
 return SCHEDULE_STATUS_LABEL[status] ?? "Not Confirmed Yet";
}

export function dayStatusTone(status: DailyScheduleStatus): string {
 return SCHEDULE_STATUS_TONE[status] ?? SCHEDULE_STATUS_TONE.NOT_CONFIRMED;
}

export function classStatusLabel(status: DailyClassStatus): string {
 return DAILY_CLASS_STATUS_LABEL[status] ?? "On Schedule";
}

export function classStatusTone(status: DailyClassStatus): string {
 return DAILY_CLASS_STATUS_TONE[status] ?? "";
}

export const ROUTINE_DAYS: RoutineDayOfWeek[] = [...PORTAL_DAYS];
