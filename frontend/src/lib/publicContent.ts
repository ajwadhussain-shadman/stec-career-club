import type {
  BlogCategory,
  PartnerType,
  SiteContent,
} from "@/types/cms";

export const BLOG_CATEGORY_LABELS: Record<BlogCategory, string> = {
  CAREER_TIPS: "Career Tips",
  EVENT_RECAP: "Event Recap",
  RESEARCH: "Research",
  NOTICE: "Notice",
};

export const BLOG_CATEGORY_OPTIONS: Array<{
  value: "all" | BlogCategory;
  label: string;
}> = [
  { value: "all", label: "All" },
  { value: "CAREER_TIPS", label: "Career Tips" },
  { value: "EVENT_RECAP", label: "Event Recap" },
  { value: "RESEARCH", label: "Research" },
  { value: "NOTICE", label: "Notice" },
];

/** Sensible display order for the old fixed Role in Club values. */
export const LEADER_GROUP_ORDER = [
  "Advisor",
  "Founder",
  "Executive Committee",
] as const;

export const LEADER_GROUP_FALLBACK_HEADING = "Club Team";

const LEGACY_LEADER_GROUP_LABELS: Record<string, string> = {
  ADVISOR: "Advisor",
  FOUNDER: "Founder",
  EXECUTIVE: "Executive Committee",
};

/**
 * Maps legacy enum-like codes to readable Role in Club labels and leaves
 * free-text values exactly as typed (trimmed).
 */
export function leaderGroupLabel(value: string | null | undefined): string {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "";
  return LEGACY_LEADER_GROUP_LABELS[trimmed] ?? trimmed;
}

export const PARTNER_TYPE_LABELS: Record<PartnerType, string> = {
  CLUB: "Partner Club",
  ASSOCIATION: "Association",
  CORPORATE: "Corporate Partner",
  MOU: "MOU / Agreement",
};

export function formatEventCategory(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^./, (char) => char.toUpperCase());
}

export function isHttpUrl(value: string | null | undefined): boolean {
  return typeof value === "string" && /^https?:\/\//i.test(value.trim());
}

export function isEmailAddress(value: string | null | undefined): boolean {
  return (
    typeof value === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  );
}

const SOCIAL_LABELS = {
  facebook: "Facebook",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
} as const;

/** Real CMS social links only, deduplicated by URL, http(s) only. */
export function socialLinksFromSettings(
  settings: SiteContent | null,
): Array<{ label: string; url: string }> {
  const links: Array<{ label: string; url: string }> = [];
  const seen = new Set<string>();
  const add = (label: string, url: string) => {
    const cleanLabel = label.trim();
    const cleanUrl = url.trim();
    if (
      cleanLabel === "" ||
      !isHttpUrl(cleanUrl) ||
      seen.has(cleanUrl)
    ) {
      return;
    }
    seen.add(cleanUrl);
    links.push({ label: cleanLabel, url: cleanUrl });
  };

  for (const item of settings?.socialLinks ?? []) {
    add(item.label, item.url);
  }
  if (settings?.socials) {
    for (const key of ["facebook", "linkedin", "instagram", "whatsapp"] as const) {
      add(SOCIAL_LABELS[key], settings.socials[key] ?? "");
    }
  }
  return links;
}

export function identityItemsFromSettings(settings: SiteContent | null): string[] {
  return (settings?.identityStrip ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
