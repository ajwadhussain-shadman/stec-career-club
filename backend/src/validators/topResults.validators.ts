import { z } from "zod";
import { DEPARTMENTS } from "../models/Cohort.js";
import {
  TOP_RESULT_ENTRY_TYPES,
  TOP_RESULT_VISIBILITIES,
} from "../models/TopResult.js";
import { requiredText, shortText } from "./admin.validators.js";
import { objectIdStringSchema } from "./cms.validators.js";

const optionalGpa = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d+(\.\d+)?$/.test(value), {
    message: "Enter a GPA between 0.00 and 4.00.",
  })
  .transform((value) => (value === "" ? "" : Number(value).toFixed(2)))
  .refine((value) => value === "" || (Number(value) >= 0 && Number(value) <= 4), {
    message: "Enter a GPA between 0.00 and 4.00.",
  });

const entryFields = {
  entryType: z.enum(TOP_RESULT_ENTRY_TYPES),
  studentName: shortText(160).default(""),
  title: shortText(160).default(""),
  levelTerm: requiredText(40),
  rankLabel: shortText(40).default(""),
  gpa: optionalGpa.default(""),
  note: shortText(1000).default(""),
  visibility: z.enum(TOP_RESULT_VISIBILITIES).default("PUBLIC"),
};

function validateEntryFields(
  value: { entryType: string; studentName: string; title: string },
  ctx: z.RefinementCtx,
): void {
  if (value.entryType === "STUDENT" && value.studentName.trim() === "") {
    ctx.addIssue({
      code: "custom",
      path: ["studentName"],
      message: "Add the student name.",
    });
  }
  if (value.entryType === "RESULT_CARD" && value.title.trim() === "") {
    ctx.addIssue({
      code: "custom",
      path: ["title"],
      message: "Add a title for the result card.",
    });
  }
}

export const topResultAdminCreateSchema = z
  .strictObject({
    ...entryFields,
    department: z.enum(DEPARTMENTS),
    cohortId: z.union([objectIdStringSchema, z.null()]).optional(),
    batchLabel: shortText(80).default(""),
    isActive: z.boolean().default(true),
    displayOrder: z.number().int().min(0).optional(),
  })
  .superRefine(validateEntryFields);

export const topResultAdminUpdateSchema = z
  .strictObject({
    entryType: entryFields.entryType.optional(),
    studentName: shortText(160).optional(),
    title: shortText(160).optional(),
    department: z.enum(DEPARTMENTS).optional(),
    cohortId: z.union([objectIdStringSchema, z.null()]).optional(),
    batchLabel: shortText(80).optional(),
    levelTerm: requiredText(40).optional(),
    rankLabel: shortText(40).optional(),
    gpa: optionalGpa.optional(),
    note: shortText(1000).optional(),
    visibility: z.enum(TOP_RESULT_VISIBILITIES).optional(),
    isActive: z.boolean().optional(),
    displayOrder: z.number().int().min(0).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const topResultCrCreateSchema = z
  .strictObject({
    ...entryFields,
  })
  .superRefine(validateEntryFields);

export const topResultCrUpdateSchema = z
  .strictObject({
    entryType: entryFields.entryType.optional(),
    studentName: shortText(160).optional(),
    title: shortText(160).optional(),
    levelTerm: requiredText(40).optional(),
    rankLabel: shortText(40).optional(),
    gpa: optionalGpa.optional(),
    note: shortText(1000).optional(),
    visibility: z.enum(TOP_RESULT_VISIBILITIES).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const publicTopResultsQuerySchema = z.strictObject({
  department: z.union([z.enum(DEPARTMENTS), z.literal("")]).optional(),
});

export const portalTopResultsQuerySchema = z.strictObject({
  department: z.union([z.enum(DEPARTMENTS), z.literal("")]).optional(),
});
