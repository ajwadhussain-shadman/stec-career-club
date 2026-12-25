import { Router } from "express";
import { Types } from "mongoose";
import { adminOf } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import {
  idOf,
  serializeCohort,
  serializeEventPublic,
  toIso,
} from "../lib/cms.js";
import {
  dhakaNow,
  dayOfWeekForDate,
  isValidDateString,
} from "../lib/dhakaTime.js";
import { ApiError, assertValidObjectId, parseOrThrow } from "../lib/http.js";
import {
  copyDailyDraft,
  loadDailyDayView,
  removeGenericRoutineImage,
  resetDailySchedule,
  saveDailySchedule,
  serializeGenericRoutine,
  storeGenericRoutineImage,
  updateGenericRoutineDetails,
} from "../lib/routine.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireCloudinary } from "../middleware/requireCloudinary.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { imageUpload } from "../middleware/upload.js";
import { CohortModel, type CohortShape } from "../models/Cohort.js";
import { CampusEventModel, type CampusEventShape } from "../models/Event.js";
import { RoutineSlotModel, DAYS, type RoutineSlotShape } from "../models/RoutineSlot.js";
import {
  ScheduleOverrideModel,
  type ScheduleOverrideShape,
} from "../models/ScheduleOverride.js";
import {
  copyDaySchema,
  overrideCreateSchema,
  overrideUpdateSchema,
  slotCreateSchema,
  slotUpdateSchema,
} from "../validators/admin.validators.js";
import {
  dailyCopySchema,
  dailySchedulePutSchema,
  genericRoutineUpdateSchema,
  routineAdminDayQuerySchema,
} from "../validators/routine.validators.js";

export const adminRoutinesRouter: Router = Router();
adminRoutinesRouter.use(requireAdmin, requireDatabase);

const DAY_INDEX: Record<string, number> = Object.fromEntries(DAYS.map((day, index) => [day, index]));

function serializeSlot(doc: RoutineSlotShape) {
  return {
    id: idOf(doc),
    cohortId: String(doc.cohortId),
    dayOfWeek: doc.dayOfWeek,
    startTime: doc.startTime,
    endTime: doc.endTime,
    courseCode: doc.courseCode,
    courseTitle: doc.courseTitle,
    type: doc.type,
    room: doc.room,
    teacher: doc.teacher,
    note: doc.note,
    updatedBy: doc.updatedBy,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

function serializeOverride(doc: ScheduleOverrideShape) {
  return {
    id: idOf(doc),
    cohortId: String(doc.cohortId),
    date: doc.date,
    overrideType: doc.overrideType,
    targetSlotId: doc.targetSlotId ? String(doc.targetSlotId) : null,
    startTime: doc.startTime,
    endTime: doc.endTime,
    courseCode: doc.courseCode,
    courseTitle: doc.courseTitle,
    type: doc.type,
    room: doc.room,
    teacher: doc.teacher,
    reason: doc.reason,
    updatedBy: doc.updatedBy,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

async function loadCohort(cohortIdParam: string) {
  assertValidObjectId(cohortIdParam, "cohort id");
  const cohort = await CohortModel.findById(cohortIdParam).lean();
  if (!cohort) throw new ApiError(404, "COHORT_NOT_FOUND", "Cohort not found.");
  return cohort as unknown as CohortShape & { _id: Types.ObjectId };
}

interface OverrideShapeInput {
  overrideType: string;
  targetSlotId?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  courseCode?: string;
  courseTitle?: string;
}

function validateOverrideShape(input: OverrideShapeInput): void {
  if (input.startTime && input.endTime && input.endTime <= input.startTime) {
    throw new ApiError(400, "INVALID_TIME_RANGE", "endTime must be after startTime.");
  }
  if (input.overrideType === "EXTRA_CLASS") {
    if (!input.startTime || !input.endTime || !input.courseCode || !input.courseTitle) {
      throw new ApiError(400, "VALIDATION_ERROR", "EXTRA_CLASS requires startTime, endTime, courseCode and courseTitle.");
    }
  }
  if (input.overrideType === "RESCHEDULED") {
    if (!input.targetSlotId || !input.startTime || !input.endTime) {
      throw new ApiError(400, "VALIDATION_ERROR", "RESCHEDULED requires targetSlotId, startTime and endTime.");
    }
  }
  if ((input.overrideType === "CANCELLED" || input.overrideType === "ROOM_SWAP") && !input.targetSlotId) {
    throw new ApiError(400, "VALIDATION_ERROR", `${input.overrideType} requires targetSlotId.`);
  }
}

/* ------------------------------ Cohort bundle ----------------------------- */

adminRoutinesRouter.get("/:cohortId", async (req, res) => {
  const cohort = await loadCohort(String(req.params.cohortId ?? ""));
  const [slots, overrides] = await Promise.all([
    RoutineSlotModel.find({ cohortId: cohort._id }).lean(),
    ScheduleOverrideModel.find({ cohortId: cohort._id }).sort({ date: -1, createdAt: -1 }).lean(),
  ]);

  const sortedSlots = (slots as unknown as RoutineSlotShape[]).sort(
    (a, b) =>
      (DAY_INDEX[a.dayOfWeek] ?? 0) - (DAY_INDEX[b.dayOfWeek] ?? 0) ||
      a.startTime.localeCompare(b.startTime),
  );

  res.status(200).json({
    cohort: serializeCohort(cohort),
    slots: sortedSlots.map(serializeSlot),
    overrides: (overrides as unknown as ScheduleOverrideShape[]).map(serializeOverride),
  });
});

/* --------------------- Confirmed daily classes (nightly) ------------------ */

adminRoutinesRouter.get("/:cohortId/day", async (req, res) => {
 const cohort = await loadCohort(String(req.params.cohortId ?? ""));
 const query = parseOrThrow(routineAdminDayQuerySchema, req.query ?? {});
 const view = await loadDailyDayView(cohort, query.date);
 res.status(200).json({ cohort: serializeCohort(cohort), ...view });
});

adminRoutinesRouter.put("/:cohortId/day", async (req, res) => {
 const cohort = await loadCohort(String(req.params.cohortId ?? ""));
 const parsed = parseOrThrow(dailySchedulePutSchema, req.body ?? {});
 const actor = adminOf(res);
 await saveDailySchedule(cohort, actor, parsed);
 const view = await loadDailyDayView(cohort, parsed.date);
 res.status(200).json({ success: true, cohort: serializeCohort(cohort), ...view });
});

adminRoutinesRouter.delete("/:cohortId/day", async (req, res) => {
 const cohort = await loadCohort(String(req.params.cohortId ?? ""));
 const query = parseOrThrow(routineAdminDayQuerySchema, req.query ?? {});
 const actor = adminOf(res);
 await resetDailySchedule(cohort, actor, query.date);
 const view = await loadDailyDayView(cohort, query.date);
 res.status(200).json({ success: true, cohort: serializeCohort(cohort), ...view });
});

adminRoutinesRouter.post("/:cohortId/day/copy", async (req, res) => {
 const cohort = await loadCohort(String(req.params.cohortId ?? ""));
 const parsed = parseOrThrow(dailyCopySchema, req.body ?? {});
 const result = await copyDailyDraft(cohort, parsed);
 res.status(200).json(result);
});

/* ------------------------- Official / generic routine --------------------- */

adminRoutinesRouter.get("/:cohortId/generic", async (req, res) => {
 const cohort = await loadCohort(String(req.params.cohortId ?? ""));
 res.status(200).json({
  cohort: serializeCohort(cohort),
  genericRoutine: serializeGenericRoutine(cohort),
 });
});

adminRoutinesRouter.patch("/:cohortId/generic", async (req, res) => {
 const cohort = await loadCohort(String(req.params.cohortId ?? ""));
 const parsed = parseOrThrow(genericRoutineUpdateSchema, req.body ?? {});
 const actor = adminOf(res);
 const next = await updateGenericRoutineDetails(String(cohort._id), actor, parsed);
 res.status(200).json({
  cohort: serializeCohort(cohort),
  genericRoutine: serializeGenericRoutine({ genericRoutine: next }),
 });
});

adminRoutinesRouter.post(
 "/:cohortId/generic/image",
 requireCloudinary,
 imageUpload.single("image"),
 async (req, res) => {
  const cohort = await loadCohort(String(req.params.cohortId ?? ""));
  if (!req.file) {
   throw new ApiError(400, "NO_FILE", "Choose a photo first, then upload.");
  }
  const actor = adminOf(res);
  const altText =
   typeof req.body?.altText === "string" ? req.body.altText.trim().slice(0, 300) : undefined;
  const next = await storeGenericRoutineImage(
   String(cohort._id),
   actor,
   req.file,
   altText,
  );
  res.status(200).json({
   cohort: serializeCohort(cohort),
   genericRoutine: serializeGenericRoutine({ genericRoutine: next }),
  });
 },
);

adminRoutinesRouter.delete("/:cohortId/generic/image", async (req, res) => {
 const cohort = await loadCohort(String(req.params.cohortId ?? ""));
 const actor = adminOf(res);
 const next = await removeGenericRoutineImage(String(cohort._id), actor);
 res.status(200).json({
  cohort: serializeCohort(cohort),
  genericRoutine: serializeGenericRoutine({ genericRoutine: next }),
 });
});

/* --------------------------------- Slots ---------------------------------- */

adminRoutinesRouter.post("/:cohortId/slots", async (req, res) => {
  const cohort = await loadCohort(String(req.params.cohortId ?? ""));
  const parsed = parseOrThrow(slotCreateSchema, req.body ?? {});
  if (parsed.endTime <= parsed.startTime) {
    throw new ApiError(400, "INVALID_TIME_RANGE", "endTime must be after startTime.");
  }
  const actor = adminOf(res);
  const doc = await RoutineSlotModel.create({
    ...parsed,
    cohortId: cohort._id,
    updatedBy: actor.id,
  });
  await writeAuditLog({
    actor,
    action: AUDIT.ROUTINE_SLOT_CREATED,
    targetEntity: "RoutineSlot",
    targetId: String(doc._id),
    targetCohortId: String(cohort._id),
    summary: `Added ${parsed.dayOfWeek} ${parsed.startTime}-${parsed.endTime} ${parsed.courseCode} to ${cohort.department} ${cohort.batchLabel}.`,
  });
  res.status(201).json({ item: serializeSlot(doc.toObject() as unknown as RoutineSlotShape) });
});

adminRoutinesRouter.post("/:cohortId/slots/copy-day", async (req, res) => {
  const cohort = await loadCohort(String(req.params.cohortId ?? ""));
  const { sourceDay, targetDay } = parseOrThrow(copyDaySchema, req.body ?? {});
  const actor = adminOf(res);

  const sourceSlots = (await RoutineSlotModel.find({
    cohortId: cohort._id,
    dayOfWeek: sourceDay,
  })
    .sort({ startTime: 1 })
    .lean()) as unknown as RoutineSlotShape[];

  if (sourceSlots.length === 0) {
    throw new ApiError(400, "NO_SLOTS_TO_COPY", `${sourceDay} has no slots to copy.`);
  }

  const originals = new Set(
    (
      await RoutineSlotModel.find({ cohortId: cohort._id, dayOfWeek: targetDay })
        .select("startTime endTime courseCode")
        .lean()
    ).map((slot) => `${slot.startTime}|${slot.endTime}|${slot.courseCode}`),
  );

  const created: RoutineSlotShape[] = [];
  for (const slot of sourceSlots) {
    const key = `${slot.startTime}|${slot.endTime}|${slot.courseCode}`;
    if (originals.has(key)) continue;
    const doc = await RoutineSlotModel.create({
      cohortId: cohort._id,
      dayOfWeek: targetDay,
      startTime: slot.startTime,
      endTime: slot.endTime,
      courseCode: slot.courseCode,
      courseTitle: slot.courseTitle,
      type: slot.type,
      room: slot.room,
      teacher: slot.teacher,
      note: slot.note,
      updatedBy: actor.id,
    });
    created.push(doc.toObject() as unknown as RoutineSlotShape);
  }

  await writeAuditLog({
    actor,
    action: AUDIT.ROUTINE_COPIED,
    targetEntity: "RoutineSlot",
    targetCohortId: String(cohort._id),
    summary: `Copied ${created.length} slot(s) from ${sourceDay} to ${targetDay} for ${cohort.department} ${cohort.batchLabel}.`,
  });

  res.status(201).json({ copied: created.length, items: created.map(serializeSlot) });
});

adminRoutinesRouter.patch("/:cohortId/slots/:slotId", async (req, res) => {
  const cohort = await loadCohort(String(req.params.cohortId ?? ""));
  const slotId = assertValidObjectId(String(req.params.slotId ?? ""), "slot id");
  const existing = await RoutineSlotModel.findOne({ _id: slotId, cohortId: cohort._id }).lean();
  if (!existing) throw new ApiError(404, "SLOT_NOT_FOUND", "Routine slot not found in this cohort.");
  const parsed = parseOrThrow(slotUpdateSchema, req.body ?? {});

  const startTime = parsed.startTime ?? existing.startTime;
  const endTime = parsed.endTime ?? existing.endTime;
  if (endTime <= startTime) {
    throw new ApiError(400, "INVALID_TIME_RANGE", "endTime must be after startTime.");
  }

  const actor = adminOf(res);
  const updated = await RoutineSlotModel.findByIdAndUpdate(
    slotId,
    { $set: { ...parsed, updatedBy: actor.id } },
    { new: true, runValidators: true },
  ).lean();
  if (!updated) throw new ApiError(404, "SLOT_NOT_FOUND", "Routine slot not found.");

  await writeAuditLog({
    actor,
    action: AUDIT.ROUTINE_SLOT_UPDATED,
    targetEntity: "RoutineSlot",
    targetId: slotId,
    targetCohortId: String(cohort._id),
    summary: `Updated ${updated.dayOfWeek} ${updated.courseCode} (${updated.startTime}-${updated.endTime}).`,
  });
  res.status(200).json({ item: serializeSlot(updated as unknown as RoutineSlotShape) });
});

adminRoutinesRouter.delete("/:cohortId/slots/:slotId", async (req, res) => {
  const cohort = await loadCohort(String(req.params.cohortId ?? ""));
  const slotId = assertValidObjectId(String(req.params.slotId ?? ""), "slot id");
  const deleted = await RoutineSlotModel.findOneAndDelete({ _id: slotId, cohortId: cohort._id }).lean();
  if (!deleted) throw new ApiError(404, "SLOT_NOT_FOUND", "Routine slot not found in this cohort.");

  await ScheduleOverrideModel.updateMany(
    { cohortId: cohort._id, targetSlotId: slotId },
    { $set: { targetSlotId: null } },
  );

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.ROUTINE_SLOT_DELETED,
    targetEntity: "RoutineSlot",
    targetId: slotId,
    targetCohortId: String(cohort._id),
    summary: `Deleted ${deleted.dayOfWeek} ${deleted.startTime}-${deleted.endTime} ${deleted.courseCode}.`,
  });
  res.status(200).json({ success: true, id: slotId });
});

/* ------------------------------- Overrides ------------------------------- */

adminRoutinesRouter.post("/:cohortId/overrides", async (req, res) => {
  const cohort = await loadCohort(String(req.params.cohortId ?? ""));
  const parsed = parseOrThrow(overrideCreateSchema, req.body ?? {});
  validateOverrideShape(parsed);

  if (parsed.targetSlotId) {
    assertValidObjectId(parsed.targetSlotId, "targetSlotId");
    const slotExists = await RoutineSlotModel.exists({ _id: parsed.targetSlotId, cohortId: cohort._id });
    if (!slotExists) throw new ApiError(404, "SLOT_NOT_FOUND", "Target slot not found in this cohort.");
  }
  if (parsed.overrideType === "OFF_DAY") {
    const conflict = await ScheduleOverrideModel.exists({
      cohortId: cohort._id,
      date: parsed.date,
      overrideType: "OFF_DAY",
    });
    if (conflict) {
      throw new ApiError(409, "OFF_DAY_CONFLICT", `An OFF_DAY override already exists for ${parsed.date}.`);
    }
  }

  const actor = adminOf(res);
  const doc = await ScheduleOverrideModel.create({
    cohortId: cohort._id,
    date: parsed.date,
    overrideType: parsed.overrideType,
    targetSlotId: parsed.targetSlotId ?? null,
    startTime: parsed.startTime ?? null,
    endTime: parsed.endTime ?? null,
    courseCode: parsed.courseCode ?? "",
    courseTitle: parsed.courseTitle ?? "",
    type: parsed.type ?? null,
    room: parsed.room ?? "",
    teacher: parsed.teacher ?? "",
    reason: parsed.reason,
    updatedBy: actor.id,
  });

  await writeAuditLog({
    actor,
    action: AUDIT.OVERRIDE_CREATED,
    targetEntity: "ScheduleOverride",
    targetId: String(doc._id),
    targetCohortId: String(cohort._id),
    summary: `Created ${parsed.overrideType} on ${parsed.date} for ${cohort.department} ${cohort.batchLabel}: ${parsed.reason}`,
  });
  res.status(201).json({ item: serializeOverride(doc.toObject() as unknown as ScheduleOverrideShape) });
});

adminRoutinesRouter.patch("/:cohortId/overrides/:overrideId", async (req, res) => {
  const cohort = await loadCohort(String(req.params.cohortId ?? ""));
  const overrideId = assertValidObjectId(String(req.params.overrideId ?? ""), "override id");
  const existing = await ScheduleOverrideModel.findOne({ _id: overrideId, cohortId: cohort._id });
  if (!existing) throw new ApiError(404, "OVERRIDE_NOT_FOUND", "Override not found in this cohort.");
  const parsed = parseOrThrow(overrideUpdateSchema, req.body ?? {});

  const merge = <T>(next: T | undefined, current: T): T => (next === undefined ? current : next);
  const overrideType = merge(parsed.overrideType, existing.overrideType);
  const date = merge(parsed.date, existing.date);
  const targetSlotId = merge(parsed.targetSlotId === undefined ? undefined : parsed.targetSlotId, existing.targetSlotId ? String(existing.targetSlotId) : null);
  const startTime = merge(parsed.startTime === undefined ? undefined : parsed.startTime ?? null, existing.startTime);
  const endTime = merge(parsed.endTime === undefined ? undefined : parsed.endTime ?? null, existing.endTime);
  const courseCode = merge(parsed.courseCode, existing.courseCode);
  const courseTitle = merge(parsed.courseTitle, existing.courseTitle);
  const reason = merge(parsed.reason, existing.reason);

  validateOverrideShape({ overrideType, targetSlotId, startTime, endTime, courseCode, courseTitle });

  if (targetSlotId) {
    assertValidObjectId(targetSlotId, "targetSlotId");
    const slotExists = await RoutineSlotModel.exists({ _id: targetSlotId, cohortId: cohort._id });
    if (!slotExists) throw new ApiError(404, "SLOT_NOT_FOUND", "Target slot not found in this cohort.");
  }
  if (overrideType === "OFF_DAY") {
    const conflict = await ScheduleOverrideModel.exists({
      cohortId: cohort._id,
      date,
      overrideType: "OFF_DAY",
      _id: { $ne: overrideId },
    });
    if (conflict) throw new ApiError(409, "OFF_DAY_CONFLICT", `An OFF_DAY override already exists for ${date}.`);
  }

  const actor = adminOf(res);
  const updated = await ScheduleOverrideModel.findByIdAndUpdate(
    overrideId,
    {
      $set: {
        overrideType,
        date,
        targetSlotId,
        startTime,
        endTime,
        courseCode,
        courseTitle,
        type: parsed.type === undefined ? existing.type : parsed.type,
        room: merge(parsed.room, existing.room),
        teacher: merge(parsed.teacher, existing.teacher),
        reason,
        updatedBy: actor.id,
      },
    },
    { new: true, runValidators: true },
  ).lean();
  if (!updated) throw new ApiError(404, "OVERRIDE_NOT_FOUND", "Override not found.");

  await writeAuditLog({
    actor,
    action: AUDIT.OVERRIDE_UPDATED,
    targetEntity: "ScheduleOverride",
    targetId: overrideId,
    targetCohortId: String(cohort._id),
    summary: `Updated ${overrideType} on ${date} (${updated.reason}).`,
  });
  res.status(200).json({ item: serializeOverride(updated as unknown as ScheduleOverrideShape) });
});

adminRoutinesRouter.delete("/:cohortId/overrides/:overrideId", async (req, res) => {
  const cohort = await loadCohort(String(req.params.cohortId ?? ""));
  const overrideId = assertValidObjectId(String(req.params.overrideId ?? ""), "override id");
  const deleted = await ScheduleOverrideModel.findOneAndDelete({ _id: overrideId, cohortId: cohort._id }).lean();
  if (!deleted) throw new ApiError(404, "OVERRIDE_NOT_FOUND", "Override not found in this cohort.");

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.OVERRIDE_DELETED,
    targetEntity: "ScheduleOverride",
    targetId: overrideId,
    targetCohortId: String(cohort._id),
    summary: `Deleted ${deleted.overrideType} override for ${deleted.date}.`,
  });
  res.status(200).json({ success: true, id: overrideId });
});

/* --------------------------- Day-state preview --------------------------- */

adminRoutinesRouter.get("/:cohortId/preview", async (req, res) => {
  const cohort = await loadCohort(String(req.params.cohortId ?? ""));
  const today = dhakaNow().date;
  const date = typeof req.query.date === "string" && req.query.date.trim() ? req.query.date.trim() : today;
  if (!isValidDateString(date)) {
    throw new ApiError(400, "VALIDATION_ERROR", "date must be YYYY-MM-DD.");
  }
  const dayOfWeek = dayOfWeekForDate(date);

  const [slots, overrides, eventDocs] = await Promise.all([
    RoutineSlotModel.find({ cohortId: cohort._id, dayOfWeek }).sort({ startTime: 1 }).lean(),
    ScheduleOverrideModel.find({ cohortId: cohort._id, date }).sort({ createdAt: 1 }).lean(),
    CampusEventModel.find({
      status: "PUBLISHED",
      $or: [
        { date, endDate: null },
        { date: { $lte: date }, endDate: { $gte: date } },
      ],
    })
      .sort({ startTime: 1 })
      .lean(),
  ]);

  const overrideShapes = overrides as unknown as ScheduleOverrideShape[];
  const offDay = overrideShapes.find((item) => item.overrideType === "OFF_DAY");
  const events = (eventDocs as unknown as CampusEventShape[]).map(serializeEventPublic);
  const state = offDay
    ? "OFF_DAY"
    : slots.length > 0 || overrideShapes.length > 0 || events.length > 0
      ? "SCHEDULED"
      : "EMPTY";

  res.status(200).json({
    cohort: serializeCohort(cohort),
    date,
    dayOfWeek,
    state,
    offDayReason: offDay?.reason ?? null,
    slots: (slots as unknown as RoutineSlotShape[]).map(serializeSlot),
    overrides: overrideShapes.map(serializeOverride),
    events,
    generatedAt: new Date().toISOString(),
  });
});
