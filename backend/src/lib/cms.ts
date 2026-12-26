import {
  SITE_CONTENT_KEY,
  SiteContentModel,
  type SiteContentShape,
} from "../models/SiteContent.js";
import {
  MediaAssetModel,
  type MediaAssetShape,
  type MediaSection,
} from "../models/MediaAsset.js";
import {
  CampusEventModel,
  type CampusEventShape,
  type ScheduleState,
} from "../models/Event.js";
import type { ImageShape } from "../models/common.js";
import {
  AnnouncementModel,
  type AnnouncementShape,
} from "../models/Announcement.js";
import type { BlogPostShape } from "../models/BlogPost.js";
import {
  leaderGroupDisplayName,
  type CommitteeMemberShape,
} from "../models/CommitteeMember.js";
import type { PartnerOrgShape } from "../models/PartnerOrg.js";
import type { ContactMessageShape } from "../models/ContactMessage.js";
import type { CohortShape } from "../models/Cohort.js";
import type { MembershipApplicationShape } from "../models/MembershipApplication.js";
import { buildDeliveryVariants, type CloudinarySubfolder } from "./cloudinary.js";
import { dhakaDateToIso, dhakaDateTimeMs, dhakaNow } from "./dhakaTime.js";
import { sanitizeMarkdown } from "./sanitize.js";

/* -------------------------------------------------------------------------- */
/*                              Generic helpers                               */
/* -------------------------------------------------------------------------- */

export function idOf(value: unknown): string {
  const raw = (value as { _id?: unknown } | null | undefined)?._id;
  return raw === undefined || raw === null ? "" : String(raw);
}

export function toIso(value: Date | null | undefined): string | null {
  return value instanceof Date && !Number.isNaN(value.getTime())
    ? value.toISOString()
    : null;
}

export function slugifyTitle(title: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return base || `item-${Date.now().toString(36)}`;
}

/** Appends -2, -3, ... until the base slug is unique. */
export async function generateUniqueSlug(
  title: string,
  slugExists: (slug: string) => Promise<boolean>,
): Promise<string> {
  const base = slugifyTitle(title);
  let candidate = base;
  for (let suffix = 2; suffix < 500; suffix += 1) {
    if (!(await slugExists(candidate))) return candidate;
    candidate = `${base.slice(0, 72)}-${suffix}`;
  }
  return `${base.slice(0, 64)}-${Date.now().toString(36)}`;
}

export function serializeImage(
  image: ImageShape | null | undefined,
  options: { admin?: boolean } = {},
) {
  if (!image) return null;
  return {
    url: image.url,
    altText: image.altText ?? "",
    urls: buildDeliveryVariants(image.url),
    ...(options.admin ? { publicId: image.publicId } : {}),
  };
}

/* -------------------------------------------------------------------------- */
/*                                SiteContent                                 */
/* -------------------------------------------------------------------------- */

/**
 * Smart defaults keep the homepage rich before an admin fills every field.
 * Stored non-empty values always win, so existing saved content is untouched.
 */
const DEFAULT_PILLARS = [
  {
    name: "Career Workshops & CV Clinics",
    description: "Hands-on CV, interview, and career readiness sessions.",
    order: 0,
  },
  {
    name: "Factory Visits & Industry Exposure",
    description: "Mill visits, guest talks, and direct links with textile professionals.",
    order: 1,
  },
  {
    name: "Mentoring & Alumni Links",
    description: "Guidance from seniors, alumni, and industry mentors.",
    order: 2,
  },
  {
    name: "Batch Updates & Study Resources",
    description: "Class routines, notices, notes, and exam resources in one place.",
    order: 3,
  },
];

const DEFAULT_ROADMAP = [
  {
    stage: "STEP 01",
    title: "Club Founded",
    description:
      "Founded on 5 March 2026 to connect students with opportunities, knowledge and careers.",
    order: 0,
  },
  {
    stage: "STEP 02",
    title: "Skill Building",
    description:
      "Workshops, seminars, CV clinics, and peer practice circles.",
    order: 1,
  },
  {
    stage: "STEP 03",
    title: "Industry Exposure",
    description: "Mill visits, guest talks, and industry connections.",
    order: 2,
  },
];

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

/** Canonical club founding date stored as ISO YYYY-MM-DD in SiteContent. */
export const DEFAULT_FOUNDING_DATE = "2026-03-05";

/** Human-readable founding date used by API consumers and public pages. */
export function formatFoundingDateLabel(value: string): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!iso) return value.trim();
  const year = Number(iso[1]);
  const month = Number(iso[2]);
  const day = Number(iso[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return value.trim();
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

const DEFAULT_SITE_COPY = {
  heroEyebrow: "Career Club STEC (CCS)",
  heroHeadline: "Connecting Students with Opportunities, Knowledge & Careers.",
  heroSubheadline:
    "A student-led career community at Career Club STEC (CCS), Sylhet Textile Engineering College, South Surma, Sylhet.",
  heroPrimaryCtaLabel: "Join the Club",
  heroPrimaryCtaUrl: "/join",
  heroSecondaryCtaLabel: "Explore Events",
  heroSecondaryCtaUrl: "/#events",
  aboutTitle: "Dream → Plan → Achieve",
  aboutDescription:
    "Career Club STEC (CCS) is a student-led club founded on 5 March 2026 at Sylhet Textile Engineering College, South Surma, Sylhet. Since launch we have hosted seminars, workshops, and inter-college collaborations, and welcomed the college's 2nd batch at Orientation & Fresher Reception 2026.",
  campusTitle: "Campus at STEC",
  campusDescription:
    "Classrooms, labs and shared spaces at Sylhet Textile Engineering College, South Surma, Sylhet, where Career Club STEC (CCS) meets, learns and builds.",
  programmesTitle: "Events & Programmes",
  programmesDescription:
    "Workshops, seminars, career sessions and campus events — published here as they are announced.",
  pillarsTitle: "What We Build Together",
  pillarsIntro: "Four practical tracks that connect classroom learning to real career confidence.",
  pathwaysTitle: "Choose Your Path",
  pathwaysStudentTitle: "For STEC Students",
  pathwaysStudentText:
    "Every STEC student is a club member by default. Create your student account for workshops, CV clinics, class updates and a study library built around your batch.",
  pathwaysGuestTitle: "For Industry & Guests",
  pathwaysGuestText:
    "Mentor students, host a factory visit, or speak at a session. We would love to hear from you.",
  galleryTitle: "Moments at Career Club STEC (CCS)",
  galleryDescription:
    "Seminars, workshops, campus moments and student-led events from Career Club STEC (CCS).",
  identityStrip:
    "Yarn Engineering, Fabric Engineering, Wet Process Engineering, Apparel Engineering, Affiliated with BUTEX, Open to All Batches",
  footerTagline: "Learn. Explore. Connect. Grow.",
  disambiguationLine:
    "Career Club STEC (CCS) · Sylhet Textile Engineering College, South Surma, Sylhet.",
  contactAddress: "Sylhet Textile Engineering College, South Surma, Sylhet",
} as const;

type DefaultSiteCopyKey = keyof typeof DEFAULT_SITE_COPY;

function textOrDefault(
  value: string | null | undefined,
  fallback: string,
): string {
  const trimmed = (value ?? "").trim();
  return trimmed !== "" ? (value as string) : fallback;
}

const DEFAULT_LOGO_ALT = "Career Club STEC logo";

/** Public branding shape. Never exposes Cloudinary public IDs. */
export function serializeBranding(doc: SiteContentShape | null | undefined) {
  return {
    navbarLogoUrl: doc?.navbarLogoUrl?.trim() || null,
    navbarLogoAlt: textOrDefault(doc?.navbarLogoAlt, DEFAULT_LOGO_ALT),
    navbarLogoShowWhiteTile: doc?.navbarLogoShowWhiteTile === true,
    footerLogoUrl: doc?.footerLogoUrl?.trim() || null,
    footerLogoAlt: textOrDefault(doc?.footerLogoAlt, DEFAULT_LOGO_ALT),
    footerLogoShowWhiteTile: doc?.footerLogoShowWhiteTile !== false,
    updatedAt: toIso(doc?.brandingUpdatedAt),
  };
}

/** Public + admin shape of the singleton SiteContent document (never null). */
export function serializeSiteContent(doc: SiteContentShape | null | undefined) {
  const defaulted = (key: DefaultSiteCopyKey): string =>
    textOrDefault(doc?.[key], DEFAULT_SITE_COPY[key]);

  const storedWings = [...(doc?.wings ?? [])]
    .sort((a, b) => a.order - b.order)
    .map((item, index) => ({
      name: item.name,
      description: item.description,
      order: Number.isFinite(item.order) ? item.order : index,
    }));
  const wings = storedWings.length > 0 ? storedWings : DEFAULT_PILLARS;

  const storedPipeline = [...(doc?.pipeline ?? [])]
    .sort((a, b) => a.order - b.order)
    .map((item, index) => ({
      stage: item.stage,
      title: item.title,
      description: item.description,
      order: Number.isFinite(item.order) ? item.order : index,
    }));
  const pipeline = storedPipeline.length > 0 ? storedPipeline : DEFAULT_ROADMAP;

  const foundingDate = textOrDefault(doc?.foundingDate, DEFAULT_FOUNDING_DATE);

  return {
    heroEyebrow: defaulted("heroEyebrow"),
    heroHeadline: defaulted("heroHeadline"),
    heroSubheadline: defaulted("heroSubheadline"),
    heroPrimaryCtaLabel: defaulted("heroPrimaryCtaLabel"),
    heroPrimaryCtaUrl: defaulted("heroPrimaryCtaUrl"),
    heroSecondaryCtaLabel: defaulted("heroSecondaryCtaLabel"),
    heroSecondaryCtaUrl: defaulted("heroSecondaryCtaUrl"),
    announcementText: doc?.announcementText ?? "",
    announcementLink: doc?.announcementLink ?? "",
    announcementIsActive: doc?.announcementIsActive ?? false,
    aboutTitle: defaulted("aboutTitle"),
    aboutDescription: defaulted("aboutDescription"),
    campusTitle: defaulted("campusTitle"),
    campusDescription: defaulted("campusDescription"),
    programmesTitle: defaulted("programmesTitle"),
    programmesDescription: defaulted("programmesDescription"),
    pillarsTitle: defaulted("pillarsTitle"),
    pillarsIntro: defaulted("pillarsIntro"),
    pathwaysTitle: defaulted("pathwaysTitle"),
    pathwaysStudentTitle: defaulted("pathwaysStudentTitle"),
    pathwaysStudentText: defaulted("pathwaysStudentText"),
    pathwaysGuestTitle: defaulted("pathwaysGuestTitle"),
    pathwaysGuestText: defaulted("pathwaysGuestText"),
    galleryTitle: defaulted("galleryTitle"),
    galleryDescription: defaulted("galleryDescription"),
    identityStrip: defaulted("identityStrip"),
    storyDeck: [...(doc?.storyDeck ?? [])]
      .sort((a, b) => a.order - b.order)
      .map((item, index) => ({
        key: item.key,
        number: item.number,
        title: item.title,
        description: item.description,
        order: Number.isFinite(item.order) ? item.order : index,
      })),
    wings,
    pipeline,
    highlights: [...(doc?.highlights ?? [])]
      .sort((a, b) => a.order - b.order)
      .map((item, index) => ({
        label: item.label,
        value: item.value,
        order: Number.isFinite(item.order) ? item.order : index,
      })),
    contactEmail: doc?.contactEmail ?? "",
    contactPhone: doc?.contactPhone ?? "",
    contactAddress: defaulted("contactAddress"),
    socialLinks: [...(doc?.socialLinks ?? [])].map((item) => ({
      label: item.label,
      url: item.url,
    })),
    socials: {
      facebook: doc?.socials?.facebook ?? "",
      linkedin: doc?.socials?.linkedin ?? "",
      instagram: doc?.socials?.instagram ?? "",
      whatsapp: doc?.socials?.whatsapp ?? "",
    },
    footerTagline: defaulted("footerTagline"),
    disambiguationLine: defaulted("disambiguationLine"),
    foundingDate,
    foundingDateLabel: formatFoundingDateLabel(foundingDate),
    branding: serializeBranding(doc),
    updatedAt: toIso(doc?.updatedAt),
  };
}

/* -------------------------------------------------------------------------- */
/*                                Media assets                                */
/* -------------------------------------------------------------------------- */

export function serializeMediaAsset(
  doc: MediaAssetShape,
  options: { admin?: boolean } = {},
) {
  const mediaType = doc.mediaType === "video" ? "video" : "image";
  return {
    id: idOf(doc),
    section: doc.section,
    mediaType,
    title: doc.title,
    description: doc.description,
    altText: doc.altText,
    url: doc.url,
    urls: buildDeliveryVariants(doc.url),
    posterUrl: doc.posterUrl ?? null,
    mimeType: doc.mimeType ?? null,
    sizeBytes: doc.sizeBytes ?? null,
    durationSec: doc.durationSec ?? null,
    width: doc.width ?? null,
    height: doc.height ?? null,
    fitMode: doc.fitMode === "contain" ? "contain" : "cover",
    order: doc.order,
    isActive: doc.isActive,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
    ...(options.admin ? { publicId: doc.publicId } : {}),
  };
}

export function mediaFolderForSection(
  section: MediaSection,
): CloudinarySubfolder {
  if (section === "banner") return "banners";
  if (section === "campus") return "campus";
  return "gallery";
}

export function eventFolderForType(type: "event" | "program"): CloudinarySubfolder {
  return type === "program" ? "programs" : "events";
}

/* -------------------------------------------------------------------------- */
/*                            Campus events/programmes                        */
/* -------------------------------------------------------------------------- */

export function eventStartMs(
  event: Pick<CampusEventShape, "date" | "startTime">,
): number {
  return dhakaDateTimeMs(event.date, event.startTime || "00:00");
}

export function eventEndMs(
  event: Pick<CampusEventShape, "date" | "endDate" | "startTime" | "endTime">,
): number {
  const start = eventStartMs(event);
  let end: number;
  if (event.endDate) {
    end = dhakaDateTimeMs(event.endDate, event.endTime || "23:59");
  } else if (event.endTime) {
    end = dhakaDateTimeMs(event.date, event.endTime);
  } else {
    end = start;
  }
  return Math.max(start, end);
}

export function deriveScheduleState(
  event: Pick<CampusEventShape, "date" | "endDate" | "startTime" | "endTime">,
  nowMs: number = Date.now(),
): ScheduleState {
  const start = eventStartMs(event);
  let end = eventEndMs(event);
  if (end === start) end = start + 60 * 60 * 1000;
  if (nowMs < start) return "upcoming";
  if (nowMs <= end) return "ongoing";
  return "past";
}

/** Publicly visible only when PUBLISHED + PUBLIC (enforced by callers too). */
export function publicEventWindow(event: CampusEventShape) {
  const startAt = dhakaDateToIso(event.date, event.startTime || "00:00");
  const endAt = event.endDate
    ? dhakaDateToIso(event.endDate, event.endTime || "23:59")
    : event.endTime
      ? dhakaDateToIso(event.date, event.endTime)
      : null;
  return { startAt, endAt };
}

/**
 * Legacy public shape consumed by the existing public homepage components
 * (kept stable; the homepage is not being redesigned in this step).
 */
export function serializeEventPublic(event: CampusEventShape) {
  const { startAt, endAt } = publicEventWindow(event);
  return {
    id: idOf(event),
    title: event.title,
    slug: event.slug,
    type: event.type,
    category: event.category,
    shortSummary: event.shortSummary,
    description: sanitizeMarkdown(event.description),
    coverImage: serializeImage(event.coverImage),
    gallery: [...(event.gallery ?? [])]
      .sort((a, b) => a.order - b.order)
      .map((item) => ({
        id: idOf(item),
        url: item.url,
        altText: item.altText,
        caption: item.caption,
        order: item.order,
        urls: buildDeliveryVariants(item.url),
      })),
    startAt,
    endAt,
    venue: event.venue,
    registrationUrl: event.registrationUrl,
    registrationDeadline: toIso(event.registrationDeadline),
    status: deriveScheduleState(event),
    order: event.order,
    isFeaturedOnHome: event.isFeaturedOnHome,
    featuredBadge: event.featuredBadge,
    createdAt: toIso(event.createdAt),
    updatedAt: toIso(event.updatedAt),
  };
}

/** Full admin shape with new CMS fields, visibility, status and gallery ids. */
export function serializeCampusEventAdmin(event: CampusEventShape) {
  const { startAt, endAt } = publicEventWindow(event);
  return {
    id: idOf(event),
    title: event.title,
    slug: event.slug,
    type: event.type,
    category: event.category,
    status: event.status,
    visibility: event.visibility,
    scheduleState: deriveScheduleState(event),
    date: event.date,
    endDate: event.endDate,
    startTime: event.startTime,
    endTime: event.endTime,
    startAt,
    endAt,
    venue: event.venue,
    shortSummary: event.shortSummary,
    description: event.description,
    speakerName: event.speakerName,
    speakerBio: event.speakerBio,
    collaborators: event.collaborators ?? [],
    registrationUrl: event.registrationUrl,
    registrationDeadline: toIso(event.registrationDeadline),
    coverImage: serializeImage(event.coverImage, { admin: true }),
    gallery: [...(event.gallery ?? [])]
      .sort((a, b) => a.order - b.order)
      .map((item) => ({
        id: idOf(item),
        url: item.url,
        publicId: item.publicId,
        caption: item.caption,
        altText: item.altText,
        order: item.order,
        urls: buildDeliveryVariants(item.url),
      })),
    order: event.order,
    isFeaturedOnHome: event.isFeaturedOnHome,
    featuredBadge: event.featuredBadge,
    submittedBy: event.submittedBy,
    approvedBy: event.approvedBy,
    createdAt: toIso(event.createdAt),
    updatedAt: toIso(event.updatedAt),
  };
}

/* -------------------------------------------------------------------------- */
/*                        Leadership, blog, partners, etc.                    */
/* -------------------------------------------------------------------------- */

export function serializeLeader(
  doc: CommitteeMemberShape,
  options: { admin?: boolean } = {},
) {
  return {
    id: idOf(doc),
    name: doc.name ?? "",
    group: leaderGroupDisplayName(doc.group),
    roleTitle: doc.roleTitle ?? "",
    wing: doc.wing ?? "",
    department: doc.department ?? "",
    batchLabel: doc.batchLabel ?? "",
    bio: doc.bio ?? "",
    shortQuote: doc.shortQuote ?? "",
    photo: serializeImage(doc.photo, options),
    cardImage: serializeImage(doc.cardImage, options),
    linkedinUrl: doc.linkedinUrl ?? "",
    email: doc.email ?? "",
    tenureLabel: doc.tenureLabel ?? "",
    displayOrder: doc.displayOrder,
    isActive: doc.isActive,
    showOnHome: doc.showOnHome !== false,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

export function serializeBlogPost(
  doc: BlogPostShape,
  options: { admin?: boolean } = {},
) {
  const contentMarkdown = sanitizeMarkdown(doc.contentMarkdown ?? "");
  return {
    id: idOf(doc),
    title: doc.title,
    slug: doc.slug,
    category: doc.category,
    excerpt: doc.excerpt,
    contentMarkdown,
    coverImage: serializeImage(doc.coverImage, options),
    authorName: doc.authorName,
    authorRole: doc.authorRole,
    publishedAt: toIso(doc.publishedAt),
    status: doc.status,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

export function serializePartner(
  doc: PartnerOrgShape,
  options: { admin?: boolean } = {},
) {
  return {
    id: idOf(doc),
    name: doc.name,
    type: doc.type,
    logo: serializeImage(doc.logo, options),
    websiteUrl: doc.websiteUrl,
    description: doc.description,
    displayOrder: doc.displayOrder,
    isActive: doc.isActive,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

export function serializeAnnouncement(doc: AnnouncementShape) {
  return {
    id: idOf(doc),
    title: doc.title,
    body: doc.body,
    scope: doc.scope,
    cohortId: doc.cohortId ? String(doc.cohortId) : null,
    priority: doc.priority,
    expiresAt: toIso(doc.expiresAt),
    createdBy: doc.createdBy,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

export function serializeContactMessage(doc: ContactMessageShape) {
  return {
    id: idOf(doc),
    name: doc.name,
    email: doc.email,
    subject: doc.subject,
    message: doc.message,
    isRead: doc.isRead,
    isHandled: doc.isHandled,
    handledBy: doc.handledBy,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

export function serializeCohort(doc: CohortShape) {
  return {
    id: idOf(doc),
    department: doc.department,
    batchNumber: doc.batchNumber,
    batchLabel: doc.batchLabel,
    session: doc.session,
    activeLevelTerm: doc.activeLevelTerm,
    crUserId: doc.crUserId,
    isActive: doc.isActive,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

export function serializeMembership(doc: MembershipApplicationShape) {
  return {
    id: idOf(doc),
    userId: doc.userId,
    name: doc.name,
    email: doc.email,
    phone: doc.phone,
    studentId: doc.studentId,
    department: doc.department,
    batchLabel: doc.batchLabel,
    preferredWing: doc.preferredWing,
    motivation: doc.motivation,
    paymentTxnId: doc.paymentTxnId,
    status: doc.status,
    reviewedBy: doc.reviewedBy,
    reviewNote: doc.reviewNote,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

/* -------------------------------------------------------------------------- */
/*                           Public home + settings                           */
/* -------------------------------------------------------------------------- */

export async function getSiteContent(): Promise<SiteContentShape | null> {
  return SiteContentModel.findOne({ key: SITE_CONTENT_KEY }).exec();
}

export async function getOrCreateSiteContent(): Promise<SiteContentShape> {
  const existing = await getSiteContent();
  if (existing) return existing;
  try {
    const created = await SiteContentModel.create({ key: SITE_CONTENT_KEY });
    return created.toObject() as SiteContentShape;
  } catch {
    const again = await getSiteContent();
    if (again) return again;
    throw new Error("Could not load site content.");
  }
}

/**
 * Homepage payload (shape kept stable for the current public homepage):
 *  - settings: SiteContent
 *  - banners / campusMedia / galleryMedia: active only, order ascending
 *  - events: PUBLISHED + PUBLIC, order ascending
 *  - spotlight: featured event first, else nearest upcoming PUBLISHED + PUBLIC
 */
export async function getPublicHomeData() {
  const [content, banners, campusMedia, galleryMedia, published] =
    await Promise.all([
      SiteContentModel.findOne({ key: SITE_CONTENT_KEY }).lean(),
      MediaAssetModel.find({ section: "banner", isActive: true })
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      MediaAssetModel.find({ section: "campus", isActive: true })
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      MediaAssetModel.find({ section: "gallery", isActive: true })
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      CampusEventModel.find({ status: "PUBLISHED", visibility: "PUBLIC" })
        .sort({ order: 1, date: 1, startTime: 1 })
        .lean(),
    ]);

  const publishedEvents = published as unknown as CampusEventShape[];
  const events = publishedEvents.map(serializeEventPublic);
  const now = dhakaNow();

  const featured = publishedEvents.find((event) => event.isFeaturedOnHome === true);
  const upcoming = publishedEvents
    .filter((event) => deriveScheduleState(event) !== "past")
    .sort(
      (a, b) =>
        (a.date + (a.startTime || "00:00")).localeCompare(
          b.date + (b.startTime || "00:00"),
        ) || (a.startTime || "").localeCompare(b.startTime || ""),
    );
  const spotlightDoc = featured ?? upcoming[0] ?? null;

  return {
    settings: serializeSiteContent(
      (content as unknown as SiteContentShape | null) ?? null,
    ),
    banners: banners.map((doc) =>
      serializeMediaAsset(doc as unknown as MediaAssetShape),
    ),
    campusMedia: campusMedia.map((doc) =>
      serializeMediaAsset(doc as unknown as MediaAssetShape),
    ),
    galleryMedia: galleryMedia.map((doc) =>
      serializeMediaAsset(doc as unknown as MediaAssetShape),
    ),
    spotlight: spotlightDoc ? serializeEventPublic(spotlightDoc) : null,
    events,
    meta: { todayInDhaka: now.date },
  };
}

export { AnnouncementModel };
