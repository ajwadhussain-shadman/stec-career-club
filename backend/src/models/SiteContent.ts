import { Schema, model } from "mongoose";

export interface HighlightShape {
  label: string;
  value: string;
  order: number;
}

export interface SocialLinkShape {
  label: string;
  url: string;
}

export interface StoryDeckItemShape {
  key: string;
  number: string;
  title: string;
  description: string;
  order: number;
}

export interface WingItemShape {
  name: string;
  description: string;
  order: number;
}

export interface PipelineStageShape {
  stage: string;
  title: string;
  description: string;
  order: number;
}

export interface SocialsShape {
  facebook: string;
  linkedin: string;
  instagram: string;
  whatsapp: string;
}

export interface SiteContentShape {
  key: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroPrimaryCtaLabel: string;
  heroPrimaryCtaUrl: string;
  heroSecondaryCtaLabel: string;
  heroSecondaryCtaUrl: string;
  announcementText: string;
  announcementLink: string;
  announcementIsActive: boolean;
  aboutTitle: string;
  aboutDescription: string;
  campusTitle: string;
  campusDescription: string;
  programmesTitle: string;
  programmesDescription: string;
  pillarsTitle: string;
  pillarsIntro: string;
  pathwaysTitle: string;
  pathwaysStudentTitle: string;
  pathwaysStudentText: string;
  pathwaysGuestTitle: string;
  pathwaysGuestText: string;
  galleryTitle: string;
  galleryDescription: string;
  identityStrip: string;
  storyDeck: StoryDeckItemShape[];
  wings: WingItemShape[];
  pipeline: PipelineStageShape[];
  highlights: HighlightShape[];
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  socialLinks: SocialLinkShape[];
  socials: SocialsShape;
  footerTagline: string;
  disambiguationLine: string;
  foundingDate: string;
  navbarLogoUrl: string | null;
  navbarLogoPublicId: string | null;
  navbarLogoAlt: string;
  navbarLogoShowWhiteTile: boolean;
  footerLogoUrl: string | null;
  footerLogoPublicId: string | null;
  footerLogoAlt: string;
  footerLogoShowWhiteTile: boolean;
  brandingUpdatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const highlightSchema = new Schema<HighlightShape>(
  {
    label: { type: String, default: "" },
    value: { type: String, default: "" },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const socialLinkSchema = new Schema<SocialLinkShape>(
  {
    label: { type: String, default: "" },
    url: { type: String, default: "" },
  },
  { _id: false },
);

const storyDeckSchema = new Schema<StoryDeckItemShape>(
  {
    key: { type: String, default: "" },
    number: { type: String, default: "" },
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const wingSchema = new Schema<WingItemShape>(
  {
    name: { type: String, default: "" },
    description: { type: String, default: "" },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const pipelineSchema = new Schema<PipelineStageShape>(
  {
    stage: { type: String, default: "" },
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const socialsSchema = new Schema<SocialsShape>(
  {
    facebook: { type: String, default: "" },
    linkedin: { type: String, default: "" },
    instagram: { type: String, default: "" },
    whatsapp: { type: String, default: "" },
  },
  { _id: false },
);

const siteContentSchema = new Schema<SiteContentShape>(
  {
    // Singleton document: every read/write targets { key: "singleton" }.
    key: { type: String, default: "singleton", unique: true, immutable: true },

    heroEyebrow: { type: String, default: "" },
    heroHeadline: { type: String, default: "" },
    heroSubheadline: { type: String, default: "" },
    heroPrimaryCtaLabel: { type: String, default: "" },
    heroPrimaryCtaUrl: { type: String, default: "" },
    heroSecondaryCtaLabel: { type: String, default: "" },
    heroSecondaryCtaUrl: { type: String, default: "" },

    announcementText: { type: String, default: "" },
    announcementLink: { type: String, default: "" },
    announcementIsActive: { type: Boolean, default: false },

    aboutTitle: { type: String, default: "" },
    aboutDescription: { type: String, default: "" },
    campusTitle: { type: String, default: "" },
    campusDescription: { type: String, default: "" },
    programmesTitle: { type: String, default: "" },
    programmesDescription: { type: String, default: "" },

    // New homepage sections (optional; legacy saved docs fall back to smart defaults).
    pillarsTitle: { type: String, default: "" },
    pillarsIntro: { type: String, default: "" },
    pathwaysTitle: { type: String, default: "" },
    pathwaysStudentTitle: { type: String, default: "" },
    pathwaysStudentText: { type: String, default: "" },
    pathwaysGuestTitle: { type: String, default: "" },
    pathwaysGuestText: { type: String, default: "" },
    galleryTitle: { type: String, default: "" },
    galleryDescription: { type: String, default: "" },
    identityStrip: { type: String, default: "" },

    storyDeck: { type: [storyDeckSchema], default: [] },
    wings: { type: [wingSchema], default: [] },
    pipeline: { type: [pipelineSchema], default: [] },
    highlights: { type: [highlightSchema], default: [] },

    contactEmail: { type: String, default: "" },
    contactPhone: { type: String, default: "" },
    contactAddress: { type: String, default: "" },
    socialLinks: { type: [socialLinkSchema], default: [] },
    socials: {
      type: socialsSchema,
      default: () => ({ facebook: "", linkedin: "", instagram: "", whatsapp: "" }),
    },
    footerTagline: { type: String, default: "" },

    // STEC / BUTEX disambiguation. Membership is automatic for approved
    // students; donation settings live in the separate DonationConfig model.
    disambiguationLine: { type: String, default: "" },
    foundingDate: { type: String, default: "2026-03-05" },

    // Separate Navbar and Footer logos. Null URLs fall back to the static crest.
    navbarLogoUrl: { type: String, default: null },
    navbarLogoPublicId: { type: String, default: null },
    navbarLogoAlt: { type: String, default: "Career Club STEC logo" },
    navbarLogoShowWhiteTile: { type: Boolean, default: false },
    footerLogoUrl: { type: String, default: null },
    footerLogoPublicId: { type: String, default: null },
    footerLogoAlt: { type: String, default: "Career Club STEC logo" },
    footerLogoShowWhiteTile: { type: Boolean, default: true },
    brandingUpdatedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: "sitecontents",
    minimize: false,
  },
);

export const SITE_CONTENT_KEY = "singleton";

export const SiteContentModel = model<SiteContentShape>(
  "SiteContent",
  siteContentSchema,
);
