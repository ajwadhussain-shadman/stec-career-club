/**
 * Strict Asia/Dhaka (UTC+6, no DST) calendar helpers shared by the admin API.
 * Calendar dates use "YYYY-MM-DD"; wall-clock times use zero-padded "HH:mm".
 * Every day of the week (SAT-FRI) is treated equally.
 */

export const DAYS = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"] as const;
export type DayOfWeek = (typeof DAYS)[number];

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

export function isValidDateString(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidTimeString(value: string): boolean {
  return TIME_PATTERN.test(value);
}

/** Day-of-week code for a calendar date (SAT-FRI all equal). */
export function dayOfWeekForDate(date: string): DayOfWeek {
  const [year, month, day] = date.split("-").map(Number);
  const jsDay = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)).getUTCDay();
  // JS: 0=Sun..6=Sat -> SAT, SUN, MON, TUE, WED, THU, FRI
  return DAYS[(jsDay + 1) % 7] ?? "SAT";
}

export interface DhakaNow {
  date: string;
  time: string;
  dayOfWeek: DayOfWeek;
}

/** Current date/time in Asia/Dhaka regardless of the server's local timezone. */
export function dhakaNow(now: Date = new Date()): DhakaNow {
  const shifted = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const date = shifted.toISOString().slice(0, 10);
  const time = shifted.toISOString().slice(11, 16);
  return { date, time, dayOfWeek: dayOfWeekForDate(date) };
}

export function addDaysToDateString(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

/** Converts a Dhaka wall-clock date + time into the UTC ISO instant. */
export function dhakaDateToIso(date: string, time = "00:00"): string | null {
  if (!isValidDateString(date)) return null;
  const safeTime = isValidTimeString(time) ? time : "00:00";
  const instant = new Date(`${date}T${safeTime}:00+06:00`);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}

/** Milliseconds for a Dhaka date + optional time (for ordering/comparisons). */
export function dhakaDateTimeMs(date: string, time?: string | null): number {
  const iso = dhakaDateToIso(date, time && isValidTimeString(time) ? time : "00:00");
  return iso ? new Date(iso).getTime() : 0;
}

export function addMinutesToTime(time: string, minutes: number): string {
  const [hours, mins] = time.split(":").map(Number);
  const total = (hours ?? 0) * 60 + (mins ?? 0) + minutes;
  const normalized = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}
