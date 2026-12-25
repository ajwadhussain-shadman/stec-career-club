import { z } from "zod";
import { isValidDateString } from "../lib/dhakaTime.js";
import { RESOURCE_KINDS } from "../models/StudyResource.js";

const dateOnlySchema = z
 .string()
 .trim()
 .refine(isValidDateString, "Use a valid YYYY-MM-DD date.");

const objectIdSchema = z
 .string()
 .trim()
 .regex(/^[a-f\d]{24}$/i, "Invalid id.");

export const portalCohortQuerySchema = z.strictObject({
 cohortId: objectIdSchema.optional(),
});

export const portalDateQuerySchema = z
 .strictObject({
  weekStart: dateOnlySchema.optional(),
  date: dateOnlySchema.optional(),
  cohortId: objectIdSchema.optional(),
 })
 .refine((value) => !(value.weekStart && value.date), {
  message: "Send either weekStart or date, not both.",
  path: ["date"],
 });

const resourceKindSchema = z.enum(RESOURCE_KINDS);

export const portalResourcesQuerySchema = z.strictObject({
 q: z.string().trim().max(120).optional(),
 kind: resourceKindSchema.optional(),
 type: resourceKindSchema.optional(),
 category: resourceKindSchema.optional(),
 levelTerm: z.string().trim().max(40).optional(),
 cohortId: objectIdSchema.optional(),
});

export const portalAnnouncementsQuerySchema = z.strictObject({
 cohortId: objectIdSchema.optional(),
 page: z.coerce.number().int().min(1).optional(),
 limit: z.coerce.number().int().min(1).max(50).optional(),
});

export const portalProfileUpdateSchema = z.strictObject({
 phone: z
  .string()
  .trim()
  .max(40)
  .refine(
   (value) => value === "" || /^[+0-9][0-9+\-\s()]{5,39}$/.test(value),
   "Enter a valid phone number using digits, spaces, +, - or brackets.",
  ),
});
