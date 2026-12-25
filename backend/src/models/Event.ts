import { Schema, model, type Types } from "mongoose";
import { createImageSchema, type ImageShape } from "./common.js";

export const EVENT_TYPES = ["event", "program"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_CATEGORIES = [
  "SEMINAR",
  "WORKSHOP",
  "COMPETITION",
  "CAMPUS_FUNCTION",
  "ORIENTATION",
  "INDUSTRIAL_TOUR",
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const EVENT_STATUSES = [
  "DRAFT",
  "PENDING_ADMIN",
  "PUBLISHED",
  "ARCHIVED",
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_VISIBILITIES = ["PUBLIC", "STUDENTS_ONLY"] as const;
export type EventVisibility = (typeof EVENT_VISIBILITIES)[number];

export type ScheduleState = "upcoming" | "ongoing" | "past";

export interface GalleryImageShape {
  _id?: Types.ObjectId;
  url: string;
  publicId: string;
  caption: string;
  altText: string;
  order: number;
}

export interface CampusEventShape {
  title: string;
  slug: string;
  type: EventType;
  category: EventCategory;
  status: EventStatus;
  visibility: EventVisibility;
  /** Asia/Dhaka calendar date "YYYY-MM-DD". */
  date: string;
  endDate: string | null;
  /** Zero-padded "HH:mm" Asia/Dhaka wall time. */
  startTime: string;
  endTime: string | null;
  venue: string;
  shortSummary: string;
  /** Sanitized Markdown. */
  description: string;
  speakerName: string;
  speakerBio: string;
  collaborators: string[];
  registrationUrl: string;
  registrationDeadline: Date | null;
  coverImage: ImageShape | null;
  gallery: GalleryImageShape[];
  order: number;
  isFeaturedOnHome: boolean;
  featuredBadge: string;
  submittedBy: string | null;
  approvedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const galleryImageSchema = new Schema<GalleryImageShape>({
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  caption: { type: String, default: "" },
  altText: { type: String, default: "" },
  order: { type: Number, default: 0 },
});

const campusEventSchema = new Schema<CampusEventShape>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    type: { type: String, enum: EVENT_TYPES, default: "event", index: true },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      default: "SEMINAR",
      index: true,
    },
    status: {
      type: String,
      enum: EVENT_STATUSES,
      default: "DRAFT",
      index: true,
    },
    visibility: {
      type: String,
      enum: EVENT_VISIBILITIES,
      default: "PUBLIC",
      index: true,
    },
    date: { type: String, required: true, index: true },
    endDate: { type: String, default: null },
    startTime: { type: String, default: "" },
    endTime: { type: String, default: null },
    venue: { type: String, default: "" },
    shortSummary: { type: String, default: "" },
    description: { type: String, default: "" },
    speakerName: { type: String, default: "" },
    speakerBio: { type: String, default: "" },
    collaborators: { type: [String], default: [] },
    registrationUrl: { type: String, default: "" },
    registrationDeadline: { type: Date, default: null },
    coverImage: { type: createImageSchema(), default: null },
    gallery: { type: [galleryImageSchema], default: [] },
    order: { type: Number, default: 0, index: true },
    isFeaturedOnHome: { type: Boolean, default: false, index: true },
    featuredBadge: { type: String, default: "" },
    submittedBy: { type: String, default: null },
    approvedBy: { type: String, default: null },
  },
  {
    timestamps: true,
    collection: "campusevents",
  },
);

campusEventSchema.index({ status: 1, visibility: 1, order: 1 });
campusEventSchema.index({ date: 1, startTime: 1 });
campusEventSchema.index({ isFeaturedOnHome: 1, order: 1 });

export const CampusEventModel = model<CampusEventShape>(
  "CampusEvent",
  campusEventSchema,
);
