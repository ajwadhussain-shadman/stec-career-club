export const CLUB_FOUNDING_DATE = "2026-03-05";
export const CLUB_FOUNDING_DATE_LABEL = "5 March 2026";
export const CLUB_FOUNDING_YEAR = "2026";
export const CLUB_FULL_NAME = "Career Club STEC (CCS)";
export const COLLEGE_NAME = "Sylhet Textile Engineering College";
export const COLLEGE_ESTABLISHED_YEAR = "2025";
export const COLLEGE_AFFILIATION = "BUTEX";
export const CAMPUS_LOCATION =
  "Sylhet Textile Engineering College, South Surma, Sylhet";
export const CLUB_IDENTITY_LINE = `${CLUB_FULL_NAME} · ${CAMPUS_LOCATION}.`;
export const COLLEGE_IDENTITY_LINE = `${COLLEGE_NAME} (Est. ${COLLEGE_ESTABLISHED_YEAR}) · Affiliated with ${COLLEGE_AFFILIATION} · South Surma, Sylhet`;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Format the stored ISO club founding date (YYYY-MM-DD) for display. */
export function formatFoundingDate(value?: string | null): string {
  const raw = (value ?? "").trim();
  if (!raw) return CLUB_FOUNDING_DATE_LABEL;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
    }
  }
  const yearOnly = /^(\d{4})$/.exec(raw);
  if (yearOnly) return CLUB_FOUNDING_DATE_LABEL;
  return raw;
}

export function foundingYearOf(value?: string | null): string {
  const raw = (value ?? "").trim();
  const iso = /^(\d{4})-\d{2}-\d{2}$/.exec(raw);
  if (iso) return iso[1];
  if (/^\d{4}$/.test(raw)) return raw;
  return CLUB_FOUNDING_YEAR;
}
