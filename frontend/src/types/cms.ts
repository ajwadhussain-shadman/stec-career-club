/** Shared types mirroring the backend CMS API responses. */

export interface ImageUrls {
 banner: string;
 card: string;
 portrait: string;
 thumb: string;
}

export interface Highlight {
 label: string;
 value: string;
 order: number;
}

export interface SocialLink {
 label: string;
 url: string;
}

export interface StoryDeckItem {
 key: string;
 number: string;
 title: string;
 description: string;
 order: number;
}

export interface WingItem {
 name: string;
 description: string;
 order: number;
}

export interface PipelineStage {
 stage: string;
 title: string;
 description: string;
 order: number;
}

export interface Socials {
 facebook: string;
 linkedin: string;
 instagram: string;
 whatsapp: string;
}

export interface SiteBranding {
 navbarLogoUrl: string | null;
 navbarLogoAlt: string;
 navbarLogoShowWhiteTile: boolean;
 footerLogoUrl: string | null;
 footerLogoAlt: string;
 footerLogoShowWhiteTile: boolean;
 updatedAt: string | null;
}

export interface SiteContent {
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
 pillarsTitle?: string;
 pillarsIntro?: string;
 pathwaysTitle?: string;
 pathwaysStudentTitle?: string;
 pathwaysStudentText?: string;
 pathwaysGuestTitle?: string;
 pathwaysGuestText?: string;
 galleryTitle?: string;
 galleryDescription?: string;
 identityStrip?: string;
 storyDeck: StoryDeckItem[];
 wings: WingItem[];
 pipeline: PipelineStage[];
 highlights: Highlight[];
 contactEmail: string;
 contactPhone: string;
 contactAddress: string;
 socialLinks: SocialLink[];
 socials: Socials;
 footerTagline: string;
 disambiguationLine: string;
 foundingDate: string;
 foundingDateLabel?: string;
 branding?: SiteBranding;
 updatedAt?: string | null;
}

export type MediaSection = "banner" | "campus" | "gallery";

export type MediaType = "image" | "video";

export interface MediaItem {
 id: string;
 section: MediaSection;
 mediaType: MediaType;
 title: string;
 description: string;
 altText: string;
 /** Raw Cloudinary secure_url. */
 url: string;
 /** Delivery-time optimized URLs: f_auto/q_auto + 1600 / 1000 / 400 px limits. */
 urls: ImageUrls;
 fitMode: "cover" | "contain";
 posterUrl: string | null;
 mimeType: string | null;
 sizeBytes: number | null;
 durationSec: number | null;
 width: number | null;
 height: number | null;
 order: number;
 isActive: boolean;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface AdminMediaItem extends MediaItem {
 publicId: string;
}

export type EventType = "event" | "program";
export type EventStatus = "draft" | "upcoming" | "ongoing" | "past";

export interface EventCoverImage {
 url: string;
 altText: string;
 urls: ImageUrls;
 publicId?: string;
}

export interface EventGalleryItem {
 id: string;
 url: string;
 caption: string;
 altText: string;
 order: number;
 urls: ImageUrls;
 publicId?: string;
}

export interface EventItem {
 id: string;
 title: string;
 slug: string;
 type: EventType;
 category: string;
 shortSummary: string;
 description: string;
 coverImage: EventCoverImage | null;
 gallery: EventGalleryItem[];
 startAt: string;
 endAt: string | null;
 venue: string;
 registrationUrl: string;
 registrationDeadline: string | null;
 status: EventStatus;
 order: number;
 isFeaturedOnHome: boolean;
 featuredBadge: string;
 /** Present on portal event responses so Students Only items can be labeled. */
 visibility?: "PUBLIC" | "STUDENTS_ONLY";
 createdAt: string | null;
 updatedAt: string | null;
}

export type AdminEventItem = EventItem;

export type BlogCategory = "CAREER_TIPS" | "EVENT_RECAP" | "RESEARCH" | "NOTICE";
export type LeadershipGroup = string;
export type PartnerType = "CLUB" | "ASSOCIATION" | "CORPORATE" | "MOU";

export interface PublicImage {
 url: string;
 altText: string;
 urls: ImageUrls;
}

export interface Leader {
 id: string;
 name: string;
 group: LeadershipGroup;
 roleTitle: string;
 wing: string;
 department: string;
 batchLabel: string;
 bio: string;
 shortQuote: string;
 photo: PublicImage | null;
 cardImage: PublicImage | null;
 linkedinUrl: string;
 email: string;
 tenureLabel: string;
 displayOrder: number;
 isActive: boolean;
 showOnHome: boolean;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface BlogPost {
 id: string;
 title: string;
 slug: string;
 category: BlogCategory;
 excerpt: string;
 contentMarkdown: string;
 coverImage: PublicImage | null;
 authorName: string;
 authorRole: string;
 publishedAt: string | null;
 status: "DRAFT" | "PUBLISHED";
 createdAt: string | null;
 updatedAt: string | null;
}

export interface PartnerOrg {
 id: string;
 name: string;
 type: PartnerType;
 logo: PublicImage | null;
 websiteUrl: string;
 description: string;
 displayOrder: number;
 isActive: boolean;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface PublicAnnouncement {
 id: string;
 title: string;
 body: string;
 scope: "COHORT" | "ALL_STUDENTS" | "PUBLIC";
 cohortId: string | null;
 priority: "NORMAL" | "URGENT";
 expiresAt: string | null;
 createdBy: string;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface PublicHomeData {
 settings: SiteContent;
 banners: MediaItem[];
 campusMedia: MediaItem[];
 galleryMedia: MediaItem[];
 spotlight: EventItem | null;
 events: EventItem[];
}

export interface LightboxItem {
 id: string;
 src: string;
 title: string;
 caption: string;
 alt: string;
}
