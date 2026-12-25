import { Schema, model, type Types } from "mongoose";

export const NOTIFICATION_TYPES = [
  "ACCOUNT_APPROVED",
  "ACCOUNT_REJECTED",
  "ROLE_CHANGED",
  "COHORT_CHANGED",
  "SCHEDULE_CONFIRMED",
  "SCHEDULE_UPDATED",
  "SCHEDULE_OFF_DAY",
  "GENERIC_ROUTINE_UPDATED",
  "RESOURCE_POSTED",
  "RESOURCE_FIXED",
  "ANNOUNCEMENT_POSTED",
  "EVENT_PUBLISHED",
  "EVENT_IDEA_SUBMITTED",
  "EVENT_IDEA_REVIEWED",
  "TOP_RESULT_POSTED",
  "APPROVAL_REQUESTED",
  "BROKEN_LINK_REPORTED",
  "CONTACT_MESSAGE_RECEIVED",
  "DONATION_SUBMITTED",
  "DONATION_REVIEWED",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_CATEGORIES = [
  "ACCOUNT",
  "ACADEMIC",
  "CLUB",
  "APPROVAL",
  "ADMIN",
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export function categoryForNotificationType(type: NotificationType): NotificationCategory {
  switch (type) {
    case "ACCOUNT_APPROVED":
    case "ACCOUNT_REJECTED":
    case "ROLE_CHANGED":
    case "COHORT_CHANGED":
      return "ACCOUNT";
    case "SCHEDULE_CONFIRMED":
    case "SCHEDULE_UPDATED":
    case "SCHEDULE_OFF_DAY":
    case "GENERIC_ROUTINE_UPDATED":
    case "RESOURCE_POSTED":
    case "RESOURCE_FIXED":
    case "TOP_RESULT_POSTED":
      return "ACADEMIC";
    case "ANNOUNCEMENT_POSTED":
    case "EVENT_PUBLISHED":
    case "EVENT_IDEA_REVIEWED":
      return "CLUB";
    case "APPROVAL_REQUESTED":
      return "APPROVAL";
    case "EVENT_IDEA_SUBMITTED":
    case "BROKEN_LINK_REPORTED":
    case "CONTACT_MESSAGE_RECEIVED":
    case "DONATION_SUBMITTED":
    case "DONATION_REVIEWED":
      return "ADMIN";
  }
}

export interface NotificationShape {
  recipientUserId: Types.ObjectId;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  message: string;
  href: string;
  isRead: boolean;
  readAt: Date | null;
  actorUserId: Types.ObjectId | null;
  cohortId: Types.ObjectId | null;
  dedupeKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<NotificationShape>(
  {
    recipientUserId: {
      type: Schema.Types.ObjectId,
      ref: "user",
      required: true,
      index: true,
    },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    category: { type: String, enum: NOTIFICATION_CATEGORIES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 90 },
    message: { type: String, required: true, trim: true, maxlength: 220 },
    href: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    actorUserId: { type: Schema.Types.ObjectId, ref: "user", default: null },
    cohortId: { type: Schema.Types.ObjectId, ref: "Cohort", default: null },
    dedupeKey: { type: String, default: null },
  },
  { timestamps: true, collection: "notifications" },
);

notificationSchema.index({ recipientUserId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ recipientUserId: 1, dedupeKey: 1, createdAt: -1 });

export const NotificationModel = model<NotificationShape>(
  "Notification",
  notificationSchema,
);
