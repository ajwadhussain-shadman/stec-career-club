import { Types } from "mongoose";
import { AUDIT, writeAuditLog } from "./audit.js";
import { toIso } from "./cms.js";
import {
  buildRoutineDeliveryUrl,
  deleteCloudinaryAsset,
  uploadImage,
  type UploadedImageInput,
} from "./cloudinary.js";
import { parseDriveUrl } from "./drive.js";
import { addDaysToDateString, dayOfWeekForDate, dhakaNow, DAYS } from "./dhakaTime.js";
import { ApiError } from "./http.js";
import {
  notifyGenericRoutineUpdated,
  notifyScheduleChange,
  notifyScheduleReset,
} from "./notifications.js";
import { CohortModel, type CohortShape, type GenericRoutineShape } from "../models/Cohort.js";
import {
  DailyScheduleModel,
  type DailyClassShape,
  type DailyScheduleShape,
  type DailyScheduleStoredStatus,
} from "../models/DailySchedule.js";
import { RoutineSlotModel, type DayOfWeek, type RoutineSlotShape } from "../models/RoutineSlot.js";

type WithId<T> = T & { _id: Types.ObjectId };

export type DailyDayStatus = "NOT_CONFIRMED" | "CONFIRMED" | "OFF_DAY";

export interface RoutineActor {
  id: string;
  name: string;
  role: "CR" | "ADMIN";
}

export interface DailyClassInput {
  id?: string;
  courseCode: string;
  courseName: string;
  teacherName: string;
  room: string;
  startTime: string;
  endTime: string;
  note: string;
  classStatus: DailyClassShape["classStatus"];
}

export const DAY_NAME_FULL: Record<DayOfWeek, string> = {
  SAT: "Saturday",
  SUN: "Sunday",
  MON: "Monday",
  TUE: "Tuesday",
  WED: "Wednesday",
  THU: "Thursday",
  FRI: "Friday",
};

const DAY_INDEX: Record<DayOfWeek, number> = Object.fromEntries(
  DAYS.map((day, index) => [day, index]),
) as Record<DayOfWeek, number>;

export function routineWeekStart(date: string): string {
  const index = DAY_INDEX[dayOfWeekForDate(date)] ?? 0;
  return addDaysToDateString(date, -index);
}

export function routineWeekDates(weekStart: string): string[] {
  return DAYS.map((_, index) => addDaysToDateString(weekStart, index));
}

function classIdOf(item: DailyClassShape): string {
  const id = (item as unknown as { _id?: Types.ObjectId })._id;
  return id ? String(id) : "";
}

export function serializeDailyClass(item: DailyClassShape) {
  return {
    id: classIdOf(item),
    courseCode: item.courseCode ?? "",
    courseName: item.courseName,
    teacherName: item.teacherName ?? "",
    room: item.room ?? "",
    startTime: item.startTime,
    endTime: item.endTime,
    note: item.note ?? "",
    classStatus: item.classStatus ?? "SCHEDULED",
  };
}

export function serializeDailyDay(
  date: string,
  doc: DailyScheduleShape | null | undefined,
) {
  const dayOfWeek = dayOfWeekForDate(date);
  const status: DailyDayStatus = doc?.status ?? "NOT_CONFIRMED";
  const classes =
    status === "CONFIRMED" && doc
      ? (doc.classes ?? []).map(serializeDailyClass)
      : [];
  return {
    date,
    dayOfWeek,
    dayName: DAY_NAME_FULL[dayOfWeek],
    status,
    classes,
    offDayReason: status === "OFF_DAY" ? doc?.offDayReason ?? "" : "",
    generalNote: doc?.generalNote ?? "",
    publishedAt: doc ? toIso(doc.publishedAt) : null,
    updatedAt: doc ? toIso(doc.updatedAt) : null,
    updatedByName: doc?.updatedByName ?? "",
    updatedByRole: doc?.updatedByRole ?? null,
  };
}

export function serializeGenericRoutine(
  cohort: { genericRoutine?: GenericRoutineShape | null } | null | undefined,
) {
  const stored = cohort?.genericRoutine ?? null;
  const image =
    stored?.image?.url
      ? {
          url: buildRoutineDeliveryUrl(stored.image.url),
          altText: stored.image.altText || "Official routine",
        }
      : null;
  const driveUrl = stored?.driveUrl?.trim() || null;
  let driveLink: {
    driveType: ReturnType<typeof parseDriveUrl>["driveType"];
    driveId: string;
    resourceKey: string | null;
    embedUrl: string | null;
    openUrl: string;
    downloadUrl: string | null;
  } | null = null;
  if (driveUrl) {
    try {
      const parsed = parseDriveUrl(driveUrl);
      driveLink = {
        driveType: parsed.driveType,
        driveId: parsed.driveId,
        resourceKey: parsed.resourceKey,
        embedUrl: parsed.embedUrl,
        openUrl: parsed.openUrl,
        downloadUrl: parsed.downloadUrl,
      };
    } catch {
      driveLink = null;
    }
  }
  return {
    image,
    driveUrl,
    driveLink,
    label: stored?.label ?? "",
    note: stored?.note ?? "",
    updatedAt: toIso(stored?.updatedAt ?? null),
  };
}

export function hasGenericRoutine(
  cohort: { genericRoutine?: GenericRoutineShape | null } | null | undefined,
): boolean {
  const stored = cohort?.genericRoutine;
  return Boolean(stored?.image?.url || stored?.driveUrl?.trim());
}

export async function loadDailyDayView(
  cohort: { _id: Types.ObjectId },
  date: string,
) {
  const weekStart = routineWeekStart(date);
  const dates = routineWeekDates(weekStart);
  const [doc, weekDocs] = await Promise.all([
    DailyScheduleModel.findOne({ cohortId: cohort._id, date }).lean(),
    DailyScheduleModel.find({
      cohortId: cohort._id,
      date: { $in: dates },
    })
      .select("date status")
      .lean(),
  ]);
  const statusByDate = new Map(
    weekDocs.map((item) => [String(item.date), item.status as DailyDayStatus]),
  );
  const now = dhakaNow();
  return {
    ...serializeDailyDay(date, doc as unknown as DailyScheduleShape | null),
    weekStart,
    weekEnd: dates[dates.length - 1] ?? weekStart,
    weekDays: dates.map((dayDate) => ({
      date: dayDate,
      dayOfWeek: dayOfWeekForDate(dayDate),
      status: statusByDate.get(dayDate) ?? "NOT_CONFIRMED",
    })),
    todayDate: now.date,
    tomorrowDate: addDaysToDateString(now.date, 1),
  };
}

export async function saveDailySchedule(
  cohort: WithId<CohortShape>,
  actor: RoutineActor,
  input: {
    date: string;
    status: DailyScheduleStoredStatus;
    offDayReason: string;
    generalNote: string;
    classes: DailyClassInput[];
  },
) {
  const now = new Date();
  const existing = await DailyScheduleModel.findOne({
    cohortId: cohort._id,
    date: input.date,
  })
    .select("status")
    .lean();
  const sorted = input.classes
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        a.item.startTime.localeCompare(b.item.startTime) || a.index - b.index,
    );
  const classes =
    input.status === "OFF_DAY"
      ? []
      : sorted.map(({ item }) => {
          const doc: Record<string, unknown> = {
            courseCode: item.courseCode.trim().toUpperCase(),
            courseName: item.courseName.trim(),
            teacherName: item.teacherName.trim(),
            room: item.room.trim(),
            startTime: item.startTime,
            endTime: item.endTime,
            note: item.note.trim(),
            classStatus: item.classStatus,
          };
          if (item.id) doc._id = new Types.ObjectId(item.id);
          return doc;
        });

  const updated = await DailyScheduleModel.findOneAndUpdate(
    { cohortId: cohort._id, date: input.date },
    {
      $set: {
        status: input.status,
        offDayReason:
          input.status === "OFF_DAY" ? input.offDayReason.trim() : "",
        classes,
        generalNote: input.generalNote.trim(),
        publishedAt: now,
        updatedBy: actor.id,
        updatedByName: actor.name.trim(),
        updatedByRole: actor.role,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  ).lean();

  if (!updated) {
    throw new ApiError(500, "SAVE_FAILED", "The schedule could not be saved. Please try again.");
  }

  const classCount = classes.length;
  await writeAuditLog({
    actor,
    action: AUDIT.DAILY_SCHEDULE_PUBLISHED,
    targetEntity: "DailySchedule",
    targetId: String(updated._id),
    targetCohortId: String(cohort._id),
    summary:
      input.status === "OFF_DAY"
        ? `Marked ${input.date} as Off Day for ${cohort.department} ${cohort.batchLabel}${input.offDayReason.trim() ? ` (${input.offDayReason.trim()})` : ""}.`
        : `Published ${classCount} confirmed class${classCount === 1 ? "" : "es"} for ${input.date} in ${cohort.department} ${cohort.batchLabel}.`,
  });
  await notifyScheduleChange({
    cohortId: String(cohort._id),
    date: input.date,
    status: input.status,
    existed: Boolean(existing),
    previousStatus: existing?.status ?? null,
    classCount,
    offDayReason: input.offDayReason,
    cohortLabel: `${cohort.department} ${cohort.batchLabel}`,
    actorUserId: actor.id,
  });

  return serializeDailyDay(
    input.date,
    updated as unknown as DailyScheduleShape,
  );
}

export async function resetDailySchedule(
  cohort: WithId<CohortShape>,
  actor: RoutineActor,
  date: string,
) {
  const deleted = await DailyScheduleModel.findOneAndDelete({
    cohortId: cohort._id,
    date,
  }).lean();
  if (deleted) {
    await writeAuditLog({
      actor,
      action: AUDIT.DAILY_SCHEDULE_RESET,
      targetEntity: "DailySchedule",
      targetId: String(deleted._id),
      targetCohortId: String(cohort._id),
      summary: `Reset the daily schedule for ${date} in ${cohort.department} ${cohort.batchLabel} back to Not Confirmed.`,
    });
    await notifyScheduleReset({
      cohortId: String(cohort._id),
      date,
      cohortLabel: `${cohort.department} ${cohort.batchLabel}`,
      actorUserId: actor.id,
    });
  }
  return Boolean(deleted);
}

export async function copyDailyDraft(
  cohort: WithId<CohortShape>,
  input: {
    targetDate: string;
    source: "date" | "template";
    sourceDate?: string;
    dayOfWeek?: DayOfWeek;
  },
) {
  if (input.source === "date") {
    if (!input.sourceDate) {
      throw new ApiError(400, "VALIDATION_ERROR", "Choose the confirmed date to copy from.");
    }
    const sourceDoc = await DailyScheduleModel.findOne({
      cohortId: cohort._id,
      date: input.sourceDate,
    }).lean();
    if (!sourceDoc || sourceDoc.status !== "CONFIRMED") {
      throw new ApiError(
        404,
        "NO_SOURCE_SCHEDULE",
        "That date has no confirmed classes to copy.",
      );
    }
    return {
      targetDate: input.targetDate,
      source: "date" as const,
      sourceDate: input.sourceDate,
      dayOfWeek: null,
      generalNote: sourceDoc.generalNote ?? "",
      classes: (sourceDoc.classes ?? []).map((item) => {
        const serialized = serializeDailyClass(item as unknown as DailyClassShape);
        return { ...serialized, id: "" };
      }),
    };
  }

  if (!input.dayOfWeek) {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose the saved template day to copy from.");
  }
  const slots = (await RoutineSlotModel.find({
    cohortId: cohort._id,
    dayOfWeek: input.dayOfWeek,
  })
    .sort({ startTime: 1 })
    .lean()) as unknown as WithId<RoutineSlotShape>[];
  if (slots.length === 0) {
    throw new ApiError(
      404,
      "NO_SLOTS_TO_COPY",
      "No saved template classes exist for that day yet.",
    );
  }
  return {
    targetDate: input.targetDate,
    source: "template" as const,
    sourceDate: null,
    dayOfWeek: input.dayOfWeek,
    generalNote: "",
    classes: slots.map((slot) => ({
      id: "",
      courseCode: slot.courseCode,
      courseName: slot.courseTitle,
      teacherName: slot.teacher,
      room: slot.room,
      startTime: slot.startTime,
      endTime: slot.endTime,
      note: slot.note,
      classStatus: "SCHEDULED" as const,
    })),
  };
}

function normalizeGenericRoutine(
  cohort: Pick<CohortShape, "genericRoutine">,
): GenericRoutineShape {
  const stored = cohort.genericRoutine;
  return {
    image: stored?.image ?? null,
    driveUrl: stored?.driveUrl ?? null,
    label: stored?.label ?? "",
    note: stored?.note ?? "",
    updatedAt: stored?.updatedAt ?? null,
    updatedBy: stored?.updatedBy ?? null,
  };
}

async function loadCohortForRoutine(cohortId: string) {
  const cohort = await CohortModel.findById(cohortId).lean();
  if (!cohort) {
    throw new ApiError(404, "COHORT_NOT_FOUND", "That batch could not be found.");
  }
  return cohort as unknown as WithId<CohortShape>;
}

export async function updateGenericRoutineDetails(
  cohortId: string,
  actor: RoutineActor,
  input: { label?: string; note?: string; driveUrl?: string | null },
) {
  const cohort = await loadCohortForRoutine(cohortId);
  const current = normalizeGenericRoutine(cohort);
  let driveUrl = current.driveUrl;
  if (input.driveUrl !== undefined) {
    const trimmed = (input.driveUrl ?? "").trim();
    driveUrl = trimmed ? parseDriveUrl(trimmed).driveUrl : null;
  }
  const next: GenericRoutineShape = {
    ...current,
    label: input.label !== undefined ? input.label.trim() : current.label,
    note: input.note !== undefined ? input.note.trim() : current.note,
    driveUrl,
    updatedAt: new Date(),
    updatedBy: actor.id,
  };
  await CohortModel.updateOne(
    { _id: cohort._id },
    { $set: { genericRoutine: next } },
  );
  await writeAuditLog({
    actor,
    action: AUDIT.GENERIC_ROUTINE_UPDATED,
    targetEntity: "Cohort",
    targetId: String(cohort._id),
    targetCohortId: String(cohort._id),
    summary: `Updated official routine reference for ${cohort.department} ${cohort.batchLabel}.`,
  });
  await notifyGenericRoutineUpdated({
    cohortId: String(cohort._id),
    cohortLabel: `${cohort.department} ${cohort.batchLabel}`,
    actorUserId: actor.id,
    dedupeKey: `generic-details:${String(cohort._id)}`,
  });
  return next;
}

export async function storeGenericRoutineImage(
  cohortId: string,
  actor: RoutineActor,
  file: UploadedImageInput,
  altText?: string,
) {
  const cohort = await loadCohortForRoutine(cohortId);
  const current = normalizeGenericRoutine(cohort);
  const uploaded = await uploadImage(file, "routines");
  const supportedAlt = (altText?.trim() || "").slice(0, 300);
  const next: GenericRoutineShape = {
    ...current,
    image: {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText:
        supportedAlt ||
        current.image?.altText ||
        current.label.trim() ||
        "Official routine",
    },
    updatedAt: new Date(),
    updatedBy: actor.id,
  };
  try {
    const updated = await CohortModel.findByIdAndUpdate(
      cohort._id,
      { $set: { genericRoutine: next } },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) {
      throw new ApiError(404, "COHORT_NOT_FOUND", "That batch could not be found.");
    }
  } catch (error) {
    await deleteCloudinaryAsset(uploaded.publicId);
    throw error;
  }
  if (current.image?.publicId && current.image.publicId !== uploaded.publicId) {
    await deleteCloudinaryAsset(current.image.publicId);
  }
  await writeAuditLog({
    actor,
    action: AUDIT.GENERIC_ROUTINE_IMAGE_UPDATED,
    targetEntity: "Cohort",
    targetId: String(cohort._id),
    targetCohortId: String(cohort._id),
    summary: `Updated the official routine photo for ${cohort.department} ${cohort.batchLabel}.`,
  });
  await notifyGenericRoutineUpdated({
    cohortId: String(cohort._id),
    cohortLabel: `${cohort.department} ${cohort.batchLabel}`,
    actorUserId: actor.id,
    dedupeKey: `generic-image:${String(cohort._id)}`,
  });
  return next;
}

export async function removeGenericRoutineImage(
  cohortId: string,
  actor: RoutineActor,
) {
  const cohort = await loadCohortForRoutine(cohortId);
  const current = normalizeGenericRoutine(cohort);
  if (!current.image) return current;
  const oldPublicId = current.image.publicId;
  const next: GenericRoutineShape = {
    ...current,
    image: null,
    updatedAt: new Date(),
    updatedBy: actor.id,
  };
  await CohortModel.updateOne(
    { _id: cohort._id },
    { $set: { genericRoutine: next } },
  );
  if (oldPublicId) await deleteCloudinaryAsset(oldPublicId);
  await writeAuditLog({
    actor,
    action: AUDIT.GENERIC_ROUTINE_IMAGE_REMOVED,
    targetEntity: "Cohort",
    targetId: String(cohort._id),
    targetCohortId: String(cohort._id),
    summary: `Removed the official routine photo for ${cohort.department} ${cohort.batchLabel}.`,
  });
  await notifyGenericRoutineUpdated({
    cohortId: String(cohort._id),
    cohortLabel: `${cohort.department} ${cohort.batchLabel}`,
    actorUserId: actor.id,
    dedupeKey: `generic-image:${String(cohort._id)}`,
  });
  return next;
}
