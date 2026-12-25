import { z } from "zod";
import { isValidDateString } from "../lib/dhakaTime.js";
import { DAILY_CLASS_STATUSES } from "../models/DailySchedule.js";
import { DAYS } from "../models/RoutineSlot.js";
import { requiredText, shortText, timeStringSchema } from "./admin.validators.js";

const dateOnlySchema = z
  .string()
  .trim()
  .refine(isValidDateString, "Use a valid YYYY-MM-DD date.");

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, "Invalid id.");

export const routineCohortQuerySchema = z.strictObject({
  cohortId: objectIdSchema.optional(),
});

export const routineDayQuerySchema = z.strictObject({
  date: dateOnlySchema,
  cohortId: objectIdSchema.optional(),
});

export const routineAdminDayQuerySchema = z.strictObject({
  date: dateOnlySchema,
});

const dailyClassSchema = z.strictObject({
  id: objectIdSchema.optional(),
  courseCode: shortText(24).default(""),
  courseName: requiredText(160),
  teacherName: shortText(120).default(""),
  room: shortText(120).default(""),
  startTime: timeStringSchema,
  endTime: timeStringSchema,
  note: shortText(500).default(""),
  classStatus: z.enum(DAILY_CLASS_STATUSES).default("SCHEDULED"),
});

function validateDailySchedule(
  value: {
    status: "CONFIRMED" | "OFF_DAY";
    classes: Array<{ startTime: string; endTime: string }>;
  },
  ctx: z.RefinementCtx,
): void {
  if (value.status === "OFF_DAY" && value.classes.length > 0) {
    ctx.addIssue({
      code: "custom",
      path: ["classes"],
      message: "Remove classes before marking this date as an Off Day.",
    });
  }
  if (value.status === "CONFIRMED" && value.classes.length === 0) {
    ctx.addIssue({
      code: "custom",
      path: ["classes"],
      message: "Add at least one class, or mark the day as an Off Day.",
    });
  }
  value.classes.forEach((item, index) => {
    if (item.endTime <= item.startTime) {
      ctx.addIssue({
        code: "custom",
        path: ["classes", index, "endTime"],
        message: "End time must be later than start time.",
      });
    }
  });
}

export const dailySchedulePutSchema = z
  .strictObject({
    date: dateOnlySchema,
    status: z.enum(["CONFIRMED", "OFF_DAY"]),
    offDayReason: shortText(300).default(""),
    generalNote: shortText(500).default(""),
    classes: z.array(dailyClassSchema).max(40).default([]),
  })
  .superRefine(validateDailySchedule);

function validateCopySource(
  value: {
    source: "date" | "template";
    sourceDate?: string;
    dayOfWeek?: string;
    targetDate: string;
  },
  ctx: z.RefinementCtx,
): void {
  if (value.source === "date") {
    if (!value.sourceDate) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceDate"],
        message: "Choose the confirmed date to copy from.",
      });
    } else if (value.sourceDate === value.targetDate) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceDate"],
        message: "Choose a different date to copy from.",
      });
    }
  }
  if (value.source === "template" && !value.dayOfWeek) {
    ctx.addIssue({
      code: "custom",
      path: ["dayOfWeek"],
      message: "Choose the saved template day to copy from.",
    });
  }
}

export const dailyCopySchema = z
  .strictObject({
    targetDate: dateOnlySchema,
    source: z.enum(["date", "template"]),
    sourceDate: dateOnlySchema.optional(),
    dayOfWeek: z.enum(DAYS).optional(),
  })
  .superRefine(validateCopySource);

export const genericRoutineUpdateSchema = z
  .strictObject({
    label: shortText(120).optional(),
    note: shortText(600).optional(),
    driveUrl: z.union([z.string().trim().max(800), z.null()]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Change at least one reference detail before saving.",
  });

export const genericRoutineImageMetaSchema = z.strictObject({
  altText: shortText(300).optional(),
});
