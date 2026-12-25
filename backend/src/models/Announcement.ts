import { Schema, model, type Types } from "mongoose";

export const ANNOUNCEMENT_SCOPES = ["COHORT", "ALL_STUDENTS", "PUBLIC"] as const;
export type AnnouncementScope = (typeof ANNOUNCEMENT_SCOPES)[number];

export const ANNOUNCEMENT_PRIORITIES = ["NORMAL", "URGENT"] as const;
export type AnnouncementPriority = (typeof ANNOUNCEMENT_PRIORITIES)[number];

export interface AnnouncementShape {
  title: string;
  body: string;
  scope: AnnouncementScope;
  cohortId: Types.ObjectId | null;
  priority: AnnouncementPriority;
  expiresAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const announcementSchema = new Schema<AnnouncementShape>(
  {
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    scope: { type: String, enum: ANNOUNCEMENT_SCOPES, default: "PUBLIC", index: true },
    cohortId: { type: Schema.Types.ObjectId, default: null, index: true },
    priority: { type: String, enum: ANNOUNCEMENT_PRIORITIES, default: "NORMAL" },
    expiresAt: { type: Date, default: null, index: true },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true, collection: "announcements" },
);

export const AnnouncementModel = model<AnnouncementShape>(
  "Announcement",
  announcementSchema,
);
