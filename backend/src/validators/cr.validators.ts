import { z } from "zod";
import { ANNOUNCEMENT_PRIORITIES } from "../models/Announcement.js";
import { dateStringSchema, isoDateStringSchema, objectIdStringSchema } from "./cms.validators.js";
import {
 optionalTimeSchema,
 requiredText,
 resourceFields,
 shortText,
 timeStringSchema,
} from "./admin.validators.js";

export const crStudentsQuerySchema = z.strictObject({
 cohortId: objectIdStringSchema.optional(),
 status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
 search: shortText(120).optional(),
 page: z.coerce.number().int().min(1).optional(),
 limit: z.coerce.number().int().min(1).max(50).optional(),
});

export const crStudentReviewSchema = z.strictObject({
 decision: z.enum(["approve", "reject"]),
 rejectedReason: shortText(500).optional(),
});

export const crResourceCreateSchema = z.strictObject({
 kind: resourceFields.kind,
 title: resourceFields.title,
 description: resourceFields.description.default(""),
 levelTerm: resourceFields.levelTerm,
 courseCode: resourceFields.courseCode,
 courseTitle: resourceFields.courseTitle,
 examType: resourceFields.examType,
 examYear: resourceFields.examYear,
 driveUrl: resourceFields.driveUrl,
});

export const crResourceUpdateSchema = z
 .strictObject({
  kind: resourceFields.kind.optional(),
  title: resourceFields.title.optional(),
  description: resourceFields.description.optional(),
  levelTerm: resourceFields.levelTerm.optional(),
  courseCode: resourceFields.courseCode.optional(),
  courseTitle: resourceFields.courseTitle.optional(),
  examType: resourceFields.examType,
  examYear: resourceFields.examYear,
  driveUrl: resourceFields.driveUrl.optional(),
 })
 .refine((value) => Object.keys(value).length > 0, {
  message: "Provide at least one field to update.",
 });

export const crAnnouncementCreateSchema = z.strictObject({
 title: requiredText(200),
 body: requiredText(5000),
 priority: z.enum(ANNOUNCEMENT_PRIORITIES).default("NORMAL"),
 expiresAt: z.union([isoDateStringSchema, z.null()]).optional(),
});

export const crAnnouncementUpdateSchema = z
 .strictObject({
  title: requiredText(200).optional(),
  body: requiredText(5000).optional(),
  priority: z.enum(ANNOUNCEMENT_PRIORITIES).optional(),
  expiresAt: z.union([isoDateStringSchema, z.null()]).optional(),
 })
 .refine((value) => Object.keys(value).length > 0, {
  message: "Provide at least one field to update.",
 });

export const crEventCreateSchema = z.strictObject({
 title: requiredText(160),
 date: dateStringSchema,
 startTime: timeStringSchema,
 endTime: z.union([optionalTimeSchema, z.null()]).optional(),
 venue: shortText(200).default(""),
 shortSummary: shortText(600).default(""),
 description: shortText(30000).default(""),
 saveAsDraft: z.boolean().default(false),
});

export const crEventUpdateSchema = z
 .strictObject({
  title: requiredText(160).optional(),
  date: dateStringSchema.optional(),
  startTime: timeStringSchema.optional(),
  endTime: z.union([optionalTimeSchema, z.null()]).optional(),
  venue: shortText(200).optional(),
  shortSummary: shortText(600).optional(),
  description: shortText(30000).optional(),
  saveAsDraft: z.boolean().optional(),
 })
 .refine((value) => Object.keys(value).length > 0, {
  message: "Provide at least one field to update.",
 });
