import { DHAKA_TIME_ZONE } from "@/config/site";

/**
 * All public and admin display dates are formatted in Asia/Dhaka (UTC+6, no
 * DST). The backend stores every date as a UTC instant (ISO string with Z).
 */

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
 timeZone: DHAKA_TIME_ZONE,
 day: "2-digit",
 month: "short",
 year: "numeric",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-US", {
 timeZone: DHAKA_TIME_ZONE,
 month: "short",
 day: "numeric",
 year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("en-US", {
 timeZone: DHAKA_TIME_ZONE,
 hour: "numeric",
 minute: "2-digit",
 hour12: true,
});

const inputFormatter = new Intl.DateTimeFormat("en-CA", {
 timeZone: DHAKA_TIME_ZONE,
 year: "numeric",
 month: "2-digit",
 day: "2-digit",
 hour: "2-digit",
 minute: "2-digit",
 hourCycle: "h23",
});

function parse(iso: string | null | undefined): Date | null {
 if (!iso) return null;
 const date = new Date(iso);
 return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDhakaDate(iso: string | null | undefined): string {
 const date = parse(iso);
 return date ? dateFormatter.format(date) : "";
}

export function formatDhakaDateShort(iso: string | null | undefined): string {
 const date = parse(iso);
 return date ? shortDateFormatter.format(date) : "";
}

/** Today's calendar date in Asia/Dhaka as YYYY-MM-DD. */
export function dhakaTodayDate(now: Date = new Date()): string {
 return new Date(now.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const STAMP_MONTHS = [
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

/** e.g. "25 Dec, 10:50 PM" in Asia/Dhaka. */
export function formatDhakaStamp(iso: string | null | undefined): string {
 const date = parse(iso);
 if (!date) return "";
 const shifted = new Date(date.getTime() + 6 * 60 * 60 * 1000);
 const day = shifted.getUTCDate();
 const month = STAMP_MONTHS[shifted.getUTCMonth()] ?? "";
 const time = formatDhakaTime(iso);
 return `${day} ${month}, ${time}`;
}

export function formatDhakaTime(iso: string | null | undefined): string {
 const date = parse(iso);
 return date ? timeFormatter.format(date) : "";
}

/** e.g. "24 Dec 2026 — 5:00 PM" */
export function formatDhakaDateTime(iso: string | null | undefined): string {
 const datePart = formatDhakaDate(iso);
 const timePart = formatDhakaTime(iso);
 if (!datePart) return "";
 return timePart ? `${datePart} — ${timePart}` : datePart;
}

export function dhakaDateKey(iso: string | null | undefined): string {
 const date = parse(iso);
 if (!date) return "";
 const parts = inputFormatter.formatToParts(date);
 const get = (type: Intl.DateTimeFormatPartTypes) =>
  parts.find((part) => part.type === type)?.value ?? "";
 return `${get("year")}-${get("month")}-${get("day")}`;
}

export function formatDhakaRange(
 startIso: string | null | undefined,
 endIso?: string | null,
): string {
 const start = formatDhakaDate(startIso);
 if (!start) return "";
 const startTime = formatDhakaTime(startIso);
 if (!endIso) return startTime ? `${start} — ${startTime}` : start;

 const sameDay = dhakaDateKey(startIso) === dhakaDateKey(endIso);
 const endTime = formatDhakaTime(endIso);
 if (sameDay) {
  return endTime && endTime !== startTime
   ? `${start} — ${startTime} – ${endTime}`
   : `${start} — ${startTime}`;
 }
 return `${startTime} – ${formatDhakaDateTime(endIso)}`;
}

/** Converts an ISO instant to the "YYYY-MM-DDTHH:mm" value for datetime-local in Dhaka. */
export function toDhakaInputValue(iso: string | null | undefined): string {
 const date = parse(iso);
 if (!date) return "";
 const parts = inputFormatter.formatToParts(date);
 const get = (type: Intl.DateTimeFormatPartTypes) =>
  parts.find((part) => part.type === type)?.value ?? "";
 return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Interprets a datetime-local value as Asia/Dhaka wall time and returns a UTC ISO string. */
export function dhakaInputToIso(value: string): string | null {
 const trimmed = value.trim();
 if (!trimmed) return null;
 const withSeconds = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
 const date = new Date(`${withSeconds}+06:00`);
 return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export const DHAKA_DAYS = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"] as const;
export type DhakaDayOfWeek = (typeof DHAKA_DAYS)[number];

/** Day code for a YYYY-MM-DD calendar date (SAT-FRI all equal). */
export function dayOfWeekForDate(date: string): DhakaDayOfWeek {
 const [year, month, day] = date.split("-").map(Number);
 const jsDay = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)).getUTCDay();
 return DHAKA_DAYS[(jsDay + 1) % 7] ?? "SAT";
}

/** True while the event has not finished yet (uses endAt when present, else startAt). */
export function isEventUpcoming(
 event: { startAt: string; endAt?: string | null },
 now: number = Date.now(),
): boolean {
 const end = parse(event.endAt) ?? parse(event.startAt);
 return end ? end.getTime() >= now : false;
}
