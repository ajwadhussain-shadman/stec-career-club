import { z } from "zod";
import { MEDIA_FIT_MODES, MEDIA_SECTIONS } from "../models/MediaAsset.js";
import { isValidDateString } from "../lib/dhakaTime.js";

const HTTP_URL_PATTERN = /^https?:\/\/[^\s]+$/i;

export function isHttpUrl(value: string): boolean {
  if (!HTTP_URL_PATTERN.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** Allows empty, http(s) URL, site-relative path ("/events") or anchor ("#about"). */
export const ctaUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine(
    (value) =>
      value === "" || value.startsWith("/") || value.startsWith("#") || isHttpUrl(value),
    "Use an http(s) URL, a /path, or a #anchor.",
  );

/** External links must be absolute http(s) URLs (or empty where optional). */
export const externalUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine((value) => value === "" || isHttpUrl(value), "Must be an http(s) URL.");

export const requiredExternalUrlSchema = externalUrlSchema.refine(
  (value) => value !== "",
  "URL is required.",
);

export const isoDateStringSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Must be a valid ISO-8601 date/time.");

export const dateStringSchema = z
  .string()
  .trim()
  .refine(isValidDateString, "Use a valid YYYY-MM-DD date.");

export const objectIdStringSchema = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, "Invalid id.");

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens.");

export const optionalBooleanFromForm = z.preprocess((value) => {
  if (value === undefined) return undefined;
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1" || normalized === "on") return true;
    if (normalized === "false" || normalized === "0" || normalized === "off") return false;
  }
  return value;
}, z.boolean().optional());

/* -------------------------------------------------------------------------- */
/*                                Site content                                */
/* -------------------------------------------------------------------------- */

const highlightInputSchema = z.strictObject({
  label: z.string().trim().min(1).max(80),
  value: z.string().trim().min(1).max(80),
  order: z.number().int().min(0).optional(),
});

const socialLinkInputSchema = z.strictObject({
  label: z.string().trim().min(1).max(60),
  url: requiredExternalUrlSchema,
});

const storyDeckInputSchema = z.strictObject({
  key: z.string().trim().max(40),
  number: z.string().trim().max(8),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(3000),
  order: z.number().int().min(0).optional(),
});

const wingInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(1500),
  order: z.number().int().min(0).optional(),
});

const pipelineInputSchema = z.strictObject({
  stage: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(1500),
  order: z.number().int().min(0).optional(),
});

const ordered = <T extends { order?: number }>(items: T[]) =>
  items.map((item, index) => ({
    ...item,
    order: index,
  }));

const siteContentFields = {
  heroEyebrow: z.string().trim().max(120),
  heroHeadline: z.string().trim().max(200),
  heroSubheadline: z.string().trim().max(600),
  heroPrimaryCtaLabel: z.string().trim().max(60),
  heroPrimaryCtaUrl: ctaUrlSchema,
  heroSecondaryCtaLabel: z.string().trim().max(60),
  heroSecondaryCtaUrl: ctaUrlSchema,
  announcementText: z.string().trim().max(300),
  announcementLink: ctaUrlSchema,
  announcementIsActive: z.boolean(),
  aboutTitle: z.string().trim().max(160),
  aboutDescription: z.string().trim().max(5000),
  campusTitle: z.string().trim().max(160),
  campusDescription: z.string().trim().max(5000),
  programmesTitle: z.string().trim().max(160),
  programmesDescription: z.string().trim().max(5000),
  pillarsTitle: z.string().trim().max(160),
  pillarsIntro: z.string().trim().max(600),
  pathwaysTitle: z.string().trim().max(160),
  pathwaysStudentTitle: z.string().trim().max(120),
  pathwaysStudentText: z.string().trim().max(600),
  pathwaysGuestTitle: z.string().trim().max(120),
  pathwaysGuestText: z.string().trim().max(600),
  galleryTitle: z.string().trim().max(160),
  galleryDescription: z.string().trim().max(600),
  identityStrip: z.string().trim().max(600),
  storyDeck: z.array(storyDeckInputSchema).max(12).transform(ordered),
  wings: z.array(wingInputSchema).max(20).transform(ordered),
  pipeline: z.array(pipelineInputSchema).max(12).transform(ordered),
  highlights: z.array(highlightInputSchema).max(12).transform(ordered),
  contactEmail: z.union([z.literal(""), z.email()]),
  contactPhone: z.string().trim().max(40),
  contactAddress: z.string().trim().max(300),
  socialLinks: z.array(socialLinkInputSchema).max(12),
  socials: z.strictObject({
    facebook: externalUrlSchema,
    linkedin: externalUrlSchema,
    instagram: externalUrlSchema,
    whatsapp: externalUrlSchema,
  }),
  footerTagline: z.string().trim().max(400),
  disambiguationLine: z.string().trim().max(500),
  foundingDate: z
    .string()
    .trim()
    .max(10)
    .refine((value) => value === "" || isValidDateString(value), {
      message: "Use YYYY-MM-DD or leave blank.",
    }),
};

export const siteContentUpdateSchema = z
  .strictObject(
    Object.fromEntries(
      Object.entries(siteContentFields).map(([key, schema]) => [key, schema.optional()]),
    ),
  )
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

/* -------------------------------------------------------------------------- */
/*                           Branding (logos & alt)                          */
/* -------------------------------------------------------------------------- */

export const brandingSlotSchema = z.enum(["navbar", "footer"]);

export const brandingSettingsUpdateSchema = z
  .strictObject({
    navbarLogoAlt: z.string().trim().min(1).max(300).optional(),
    navbarLogoShowWhiteTile: z.boolean().optional(),
    footerLogoAlt: z.string().trim().min(1).max(300).optional(),
    footerLogoShowWhiteTile: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one branding setting to update.",
  });

/* -------------------------------------------------------------------------- */
/*                                Media assets                                */
/* -------------------------------------------------------------------------- */

export const mediaSectionSchema = z.enum(MEDIA_SECTIONS);
export const mediaFitModeSchema = z.enum(MEDIA_FIT_MODES);

export const mediaListQuerySchema = z.strictObject({
  section: mediaSectionSchema.optional(),
});

export const mediaUploadMetaSchema = z.strictObject({
  section: mediaSectionSchema,
  title: z.string().trim().max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  altText: z.string().trim().max(300).optional(),
  fitMode: mediaFitModeSchema.optional(),
  isActive: optionalBooleanFromForm,
});

export const mediaUpdateSchema = z
  .strictObject({
    title: z.string().trim().max(160).optional(),
    description: z.string().trim().max(1000).optional(),
    altText: z.string().trim().max(300).optional(),
    fitMode: mediaFitModeSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const mediaReorderSchema = z.strictObject({
  section: mediaSectionSchema,
  orderedIds: z.array(objectIdStringSchema).min(1).max(300),
});

const MAX_VIDEO_BYTES = 30 * 1024 * 1024;

function isCloudinaryVideoUrlShape(value: string): boolean {
  if (!/^https:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      /^\/[^/]+\/video\/upload\/.+/i.test(url.pathname)
    );
  } catch {
    return false;
  }
}

export const mediaSignUploadSchema = z
  .strictObject({
    section: mediaSectionSchema,
    resourceType: z.enum(["image", "video"]),
  })
  .refine((value) => value.resourceType === "image" || value.section === "banner", {
    message: "Video uploads are only supported for hero banners.",
    path: ["resourceType"],
  });

export const mediaRegisterVideoSchema = z.strictObject({
  section: z.literal("banner"),
  url: z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .refine(isCloudinaryVideoUrlShape, "Use a valid HTTPS Cloudinary video URL."),
  publicId: z.string().trim().min(1).max(500),
  title: z.string().trim().max(160).optional(),
  fitMode: mediaFitModeSchema.default("cover"),
  order: z.number().int().min(0).max(9999).optional(),
  width: z.number().int().positive().max(20000),
  height: z.number().int().positive().max(20000),
  durationSec: z.number().finite().min(0).max(7200),
  mimeType: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      (value) => value === "video/mp4" || value === "video/webm",
      "Use an MP4 or WebM video.",
    ),
  sizeBytes: z.number().int().positive().max(MAX_VIDEO_BYTES),
  posterUrl: z
    .union([
      z.literal(""),
      z
        .string()
        .trim()
        .max(1000)
        .refine(
          (value) => /^https:\/\/[^\s]+$/i.test(value),
          "posterUrl must be an HTTPS URL.",
        ),
    ])
    .nullable()
    .optional(),
});
