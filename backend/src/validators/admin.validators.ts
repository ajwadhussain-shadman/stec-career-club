import { z } from "zod";
import { EVENT_CATEGORIES, EVENT_STATUSES, EVENT_TYPES, EVENT_VISIBILITIES } from "../models/Event.js";
import { BLOG_CATEGORIES, BLOG_STATUSES } from "../models/BlogPost.js";
import { ANNOUNCEMENT_PRIORITIES, ANNOUNCEMENT_SCOPES } from "../models/Announcement.js";
import { PARTNER_TYPES } from "../models/PartnerOrg.js";
import { DEPARTMENTS } from "../models/Cohort.js";
import { DAYS, SLOT_TYPES } from "../models/RoutineSlot.js";
import { OVERRIDE_TYPES } from "../models/ScheduleOverride.js";
import { EXAM_TYPES, RESOURCE_DEPARTMENTS, RESOURCE_KINDS, RESOURCE_VISIBILITIES } from "../models/StudyResource.js";
import {
  dateStringSchema,
  externalUrlSchema,
  isoDateStringSchema,
  objectIdStringSchema,
  slugSchema,
} from "./cms.validators.js";

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const timeStringSchema = z
  .string()
  .trim()
  .regex(TIME_PATTERN, "Use 24-hour zero-padded HH:mm time.");

export const optionalTimeSchema = z.union([z.literal(""), timeStringSchema]);

export const shortText = (max: number) => z.string().trim().max(max);
export const requiredText = (max: number) => z.string().trim().min(1).max(max);

/* -------------------------------------------------------------------------- */
/*                             CampusEvent (CMS)                              */
/* -------------------------------------------------------------------------- */

const eventCreateFields = {
  title: requiredText(160),
  slug: slugSchema.optional(),
  type: z.enum(EVENT_TYPES),
  category: z.enum(EVENT_CATEGORIES),
  status: z.enum(EVENT_STATUSES),
  visibility: z.enum(EVENT_VISIBILITIES),
  date: dateStringSchema,
  endDate: z.union([dateStringSchema, z.null()]).optional(),
  startTime: optionalTimeSchema,
  endTime: z.union([optionalTimeSchema, z.null()]).optional(),
  venue: shortText(200),
  shortSummary: shortText(600),
  description: shortText(30000),
  speakerName: shortText(160),
  speakerBio: shortText(2000),
  collaborators: z.array(requiredText(120)).max(20),
  registrationUrl: externalUrlSchema,
  registrationDeadline: z.union([isoDateStringSchema, z.null()]).optional(),
  order: z.number().int().min(0).optional(),
  isFeaturedOnHome: z.boolean(),
  featuredBadge: shortText(80),
};

export const eventCreateSchema = z.strictObject({
  title: eventCreateFields.title,
  slug: eventCreateFields.slug,
  type: eventCreateFields.type.default("event"),
  category: eventCreateFields.category.default("SEMINAR"),
  status: eventCreateFields.status.default("DRAFT"),
  visibility: eventCreateFields.visibility.default("PUBLIC"),
  date: eventCreateFields.date,
  endDate: eventCreateFields.endDate,
  startTime: eventCreateFields.startTime.default(""),
  endTime: eventCreateFields.endTime,
  venue: eventCreateFields.venue.default(""),
  shortSummary: eventCreateFields.shortSummary.default(""),
  description: eventCreateFields.description.default(""),
  speakerName: eventCreateFields.speakerName.default(""),
  speakerBio: eventCreateFields.speakerBio.default(""),
  collaborators: eventCreateFields.collaborators.default([]),
  registrationUrl: eventCreateFields.registrationUrl.default(""),
  registrationDeadline: eventCreateFields.registrationDeadline,
  order: eventCreateFields.order,
  isFeaturedOnHome: eventCreateFields.isFeaturedOnHome.default(false),
  featuredBadge: eventCreateFields.featuredBadge.default(""),
});

export const eventUpdateSchema = z
  .strictObject({
    title: eventCreateFields.title.optional(),
    slug: slugSchema.optional(),
    type: z.enum(EVENT_TYPES).optional(),
    category: z.enum(EVENT_CATEGORIES).optional(),
    status: z.enum(EVENT_STATUSES).optional(),
    visibility: z.enum(EVENT_VISIBILITIES).optional(),
    date: dateStringSchema.optional(),
    endDate: z.union([dateStringSchema, z.null()]).optional(),
    startTime: optionalTimeSchema.optional(),
    endTime: z.union([optionalTimeSchema, z.null()]).optional(),
    venue: shortText(200).optional(),
    shortSummary: shortText(600).optional(),
    description: shortText(30000).optional(),
    speakerName: shortText(160).optional(),
    speakerBio: shortText(2000).optional(),
    collaborators: z.array(requiredText(120)).max(20).optional(),
    registrationUrl: externalUrlSchema.optional(),
    registrationDeadline: z.union([isoDateStringSchema, z.null()]).optional(),
    order: z.number().int().min(0).optional(),
    isFeaturedOnHome: z.boolean().optional(),
    featuredBadge: shortText(80).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const eventFeatureSchema = z.strictObject({
  isFeaturedOnHome: z.boolean(),
  featuredBadge: shortText(80).optional(),
});

export const eventReviewSchema = z.strictObject({
  decision: z.enum(["approve", "reject"]),
  note: shortText(500).optional(),
});

export const reorderSchema = z.strictObject({
  orderedIds: z.array(objectIdStringSchema).min(1).max(1000),
});

export const galleryUpdateSchema = z
  .strictObject({
    caption: shortText(240).optional(),
    altText: shortText(300).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const galleryReorderSchema = z.strictObject({
  orderedGalleryIds: z.array(objectIdStringSchema).min(1).max(60),
});

/* -------------------------------------------------------------------------- */
/*                                 Leadership                                 */
/* -------------------------------------------------------------------------- */

const optionalEmail = z.union([z.literal(""), z.email()]);

const optionalLeaderText = (max: number) =>
  z
    .union([shortText(max), z.null()])
    .transform((value) => value ?? "");

const optionalLeaderUrl = () =>
  z
    .union([externalUrlSchema, z.null()])
    .transform((value) => value ?? "");

const optionalLeaderEmail = () =>
  z
    .union([optionalEmail, z.null()])
    .transform((value) => value ?? "");

export const leaderCreateSchema = z.strictObject({
  name: requiredText(160),
  group: optionalLeaderText(80).default(""),
  roleTitle: requiredText(120),
  wing: optionalLeaderText(80).default(""),
  department: optionalLeaderText(80).default(""),
  batchLabel: optionalLeaderText(80).default(""),
  bio: optionalLeaderText(4000).default(""),
  shortQuote: optionalLeaderText(220).default(""),
  linkedinUrl: optionalLeaderUrl().default(""),
  email: optionalLeaderEmail().default(""),
  tenureLabel: optionalLeaderText(80).default(""),
  photo: z.null().optional(),
  cardImage: z.null().optional(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().default(true),
  showOnHome: z.boolean().default(true),
});

export const leaderUpdateSchema = z
  .strictObject({
    name: requiredText(160).optional(),
    group: optionalLeaderText(80).optional(),
    roleTitle: requiredText(120).optional(),
    wing: optionalLeaderText(80).optional(),
    department: optionalLeaderText(80).optional(),
    batchLabel: optionalLeaderText(80).optional(),
    bio: optionalLeaderText(4000).optional(),
    shortQuote: optionalLeaderText(220).optional(),
    linkedinUrl: optionalLeaderUrl().optional(),
    email: optionalLeaderEmail().optional(),
    tenureLabel: optionalLeaderText(80).optional(),
    photo: z.null().optional(),
    cardImage: z.null().optional(),
    displayOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
    showOnHome: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

/* -------------------------------------------------------------------------- */
/*                                    Blog                                    */
/* -------------------------------------------------------------------------- */

export const blogCreateSchema = z.strictObject({
  title: requiredText(200),
  slug: slugSchema.optional(),
  category: z.enum(BLOG_CATEGORIES).default("CAREER_TIPS"),
  excerpt: shortText(600).default(""),
  contentMarkdown: shortText(60000).default(""),
  authorName: shortText(120).default(""),
  authorRole: shortText(120).default(""),
  publishedAt: z.union([isoDateStringSchema, z.null()]).optional(),
  status: z.enum(BLOG_STATUSES).default("DRAFT"),
});

export const blogUpdateSchema = z
  .strictObject({
    title: requiredText(200).optional(),
    slug: slugSchema.optional(),
    category: z.enum(BLOG_CATEGORIES).optional(),
    excerpt: shortText(600).optional(),
    contentMarkdown: shortText(60000).optional(),
    authorName: shortText(120).optional(),
    authorRole: shortText(120).optional(),
    publishedAt: z.union([isoDateStringSchema, z.null()]).optional(),
    status: z.enum(BLOG_STATUSES).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

/* -------------------------------------------------------------------------- */
/*                                Announcements                               */
/* -------------------------------------------------------------------------- */

export const announcementCreateSchema = z
  .strictObject({
    title: requiredText(200),
    body: requiredText(5000),
    scope: z.enum(ANNOUNCEMENT_SCOPES).default("PUBLIC"),
    cohortId: z.union([objectIdStringSchema, z.null()]).optional(),
    priority: z.enum(ANNOUNCEMENT_PRIORITIES).default("NORMAL"),
    expiresAt: z.union([isoDateStringSchema, z.null()]).optional(),
  })
  .refine((value) => value.scope !== "COHORT" || Boolean(value.cohortId), {
    message: "cohortId is required for COHORT-scoped announcements.",
    path: ["cohortId"],
  });

export const announcementUpdateSchema = z
  .strictObject({
    title: requiredText(200).optional(),
    body: requiredText(5000).optional(),
    scope: z.enum(ANNOUNCEMENT_SCOPES).optional(),
    cohortId: z.union([objectIdStringSchema, z.null()]).optional(),
    priority: z.enum(ANNOUNCEMENT_PRIORITIES).optional(),
    expiresAt: z.union([isoDateStringSchema, z.null()]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

/* -------------------------------------------------------------------------- */
/*                                   Partners                                 */
/* -------------------------------------------------------------------------- */

export const partnerCreateSchema = z.strictObject({
  name: requiredText(160),
  type: z.enum(PARTNER_TYPES).default("CLUB"),
  websiteUrl: externalUrlSchema.default(""),
  description: shortText(2000).default(""),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().default(true),
});

export const partnerUpdateSchema = z
  .strictObject({
    name: requiredText(160).optional(),
    type: z.enum(PARTNER_TYPES).optional(),
    websiteUrl: externalUrlSchema.optional(),
    description: shortText(2000).optional(),
    displayOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

/* -------------------------------------------------------------------------- */
/*                             Contact / memberships                          */
/* -------------------------------------------------------------------------- */

export const contactUpdateSchema = z
  .strictObject({
    isRead: z.boolean().optional(),
    isHandled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide isRead or isHandled.",
  });

export const publicContactSchema = z.strictObject({
  name: requiredText(120),
  email: z.email(),
  subject: shortText(160).default(""),
  message: requiredText(5000),
});

/** Onboarding for a signed-in Google user; role/status/isClubMember are never accepted here. */
export const publicJoinSchema = z
  .strictObject({
    cohortId: objectIdStringSchema.optional(),
    department: z.enum(DEPARTMENTS).optional(),
    batchLabel: shortText(80).optional(),
    studentId: requiredText(40),
    phone: shortText(40).default(""),
  })
  .refine(
    (value) =>
      Boolean(value.cohortId) ||
      (value.department !== undefined &&
        value.batchLabel !== undefined &&
        value.batchLabel.trim() !== ""),
    { message: "Choose an active Department and Batch from the list." },
  );

export const membershipUpdateSchema = z.strictObject({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  reviewNote: shortText(1000).optional(),
});

/* -------------------------------------------------------------------------- */
/*                                   Cohorts                                  */
/* -------------------------------------------------------------------------- */

export const cohortCreateSchema = z.strictObject({
  department: z.enum(DEPARTMENTS),
  batchNumber: z.number().int().min(1).max(99),
  batchLabel: requiredText(80),
  session: shortText(40).default(""),
  activeLevelTerm: shortText(40).default(""),
  isActive: z.boolean().default(true),
});

export const cohortUpdateSchema = z
  .strictObject({
    batchLabel: requiredText(80).optional(),
    session: shortText(40).optional(),
    activeLevelTerm: shortText(40).optional(),
    isActive: z.boolean().optional(),
    crUserId: z.union([objectIdStringSchema, z.null()]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

/* -------------------------------------------------------------------------- */
/*                                    Users                                   */
/* -------------------------------------------------------------------------- */

export const userUpdateSchema = z
  .strictObject({
    role: z.enum(["STUDENT", "CR", "ADMIN"]).optional(),
    status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
    rejectedReason: z.union([shortText(500), z.null()]).optional(),
    cohortId: z.union([objectIdStringSchema, z.null()]).optional(),
    isClubMember: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

/* -------------------------------------------------------------------------- */
/*                             Routines & overrides                           */
/* -------------------------------------------------------------------------- */

const slotFields = {
  dayOfWeek: z.enum(DAYS),
  startTime: timeStringSchema,
  endTime: timeStringSchema,
  courseCode: z.string().trim().min(1).max(24).toUpperCase(),
  courseTitle: requiredText(160),
  type: z.enum(SLOT_TYPES),
  room: shortText(120),
  teacher: shortText(120),
  note: shortText(500),
};

export const slotCreateSchema = z.strictObject({
  dayOfWeek: slotFields.dayOfWeek,
  startTime: slotFields.startTime,
  endTime: slotFields.endTime,
  courseCode: slotFields.courseCode,
  courseTitle: slotFields.courseTitle,
  type: slotFields.type.default("THEORY"),
  room: slotFields.room.default(""),
  teacher: slotFields.teacher.default(""),
  note: slotFields.note.default(""),
});

export const slotUpdateSchema = z
  .strictObject({
    dayOfWeek: slotFields.dayOfWeek.optional(),
    startTime: timeStringSchema.optional(),
    endTime: timeStringSchema.optional(),
    courseCode: slotFields.courseCode.optional(),
    courseTitle: requiredText(160).optional(),
    type: z.enum(SLOT_TYPES).optional(),
    room: shortText(120).optional(),
    teacher: shortText(120).optional(),
    note: shortText(500).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const copyDaySchema = z
  .strictObject({
    sourceDay: z.enum(DAYS),
    targetDay: z.enum(DAYS),
  })
  .refine((value) => value.sourceDay !== value.targetDay, {
    message: "Source and target days must be different.",
    path: ["targetDay"],
  });

export const overrideCreateSchema = z.strictObject({
  date: dateStringSchema,
  overrideType: z.enum(OVERRIDE_TYPES),
  targetSlotId: z.union([objectIdStringSchema, z.null()]).optional(),
  startTime: z.union([timeStringSchema, z.null()]).optional(),
  endTime: z.union([timeStringSchema, z.null()]).optional(),
  courseCode: shortText(24).optional(),
  courseTitle: shortText(160).optional(),
  type: z.union([z.enum(SLOT_TYPES), z.null()]).optional(),
  room: shortText(120).optional(),
  teacher: shortText(120).optional(),
  reason: requiredText(500),
});

export const overrideUpdateSchema = z
  .strictObject({
    date: dateStringSchema.optional(),
    overrideType: z.enum(OVERRIDE_TYPES).optional(),
    targetSlotId: z.union([objectIdStringSchema, z.null()]).optional(),
    startTime: z.union([timeStringSchema, z.null()]).optional(),
    endTime: z.union([timeStringSchema, z.null()]).optional(),
    courseCode: shortText(24).optional(),
    courseTitle: shortText(160).optional(),
    type: z.union([z.enum(SLOT_TYPES), z.null()]).optional(),
    room: shortText(120).optional(),
    teacher: shortText(120).optional(),
    reason: requiredText(500).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

/* -------------------------------------------------------------------------- */
/*                             Study resources (Drive)                        */
/* -------------------------------------------------------------------------- */

export const resourceFields = {
  kind: z.enum(RESOURCE_KINDS),
  title: requiredText(200),
  description: shortText(1000),
  department: z.enum(RESOURCE_DEPARTMENTS),
  levelTerm: requiredText(40),
  courseCode: z.string().trim().min(1).max(24).toUpperCase(),
  courseTitle: requiredText(160),
  examType: z.union([z.enum(EXAM_TYPES), z.null()]).optional(),
  examYear: z.union([z.number().int().min(2000).max(2100), z.null()]).optional(),
  batchLabel: shortText(80),
  driveUrl: requiredText(600),
  cohortId: objectIdStringSchema,
  visibility: z.enum(RESOURCE_VISIBILITIES),
};

export const resourceCreateSchema = z.strictObject({
  kind: resourceFields.kind,
  title: resourceFields.title,
  description: resourceFields.description.default(""),
  department: resourceFields.department,
  levelTerm: resourceFields.levelTerm,
  courseCode: resourceFields.courseCode,
  courseTitle: resourceFields.courseTitle,
  examType: resourceFields.examType,
  examYear: resourceFields.examYear,
  batchLabel: resourceFields.batchLabel.default(""),
  driveUrl: resourceFields.driveUrl,
  cohortId: resourceFields.cohortId,
  visibility: resourceFields.visibility.default("COHORT"),
});

export const resourceUpdateSchema = z
  .strictObject({
    kind: z.enum(RESOURCE_KINDS).optional(),
    title: requiredText(200).optional(),
    description: shortText(1000).optional(),
    department: z.enum(RESOURCE_DEPARTMENTS).optional(),
    levelTerm: requiredText(40).optional(),
    courseCode: z.string().trim().min(1).max(24).toUpperCase().optional(),
    courseTitle: requiredText(160).optional(),
    examType: z.union([z.enum(EXAM_TYPES), z.null()]).optional(),
    examYear: z.union([z.number().int().min(2000).max(2100), z.null()]).optional(),
    batchLabel: shortText(80).optional(),
    driveUrl: requiredText(600).optional(),
    cohortId: objectIdStringSchema.optional(),
    visibility: z.enum(RESOURCE_VISIBILITIES).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });
