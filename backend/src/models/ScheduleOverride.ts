import { Schema, model, type Types } from "mongoose";
import { SLOT_TYPES, type SlotType } from "./RoutineSlot.js";

export const OVERRIDE_TYPES = [
  "OFF_DAY",
  "CANCELLED",
  "RESCHEDULED",
  "EXTRA_CLASS",
  "ROOM_SWAP",
] as const;
export type OverrideType = (typeof OVERRIDE_TYPES)[number];

export interface ScheduleOverrideShape {
  cohortId: Types.ObjectId;
  /** Exact "YYYY-MM-DD" in Asia/Dhaka (any day incl. Fri/Sat). */
  date: string;
  overrideType: OverrideType;
  targetSlotId: Types.ObjectId | null;
  startTime: string | null;
  endTime: string | null;
  courseCode: string;
  courseTitle: string;
  type: SlotType | null;
  room: string;
  teacher: string;
  reason: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const scheduleOverrideSchema = new Schema<ScheduleOverrideShape>(
  {
    cohortId: {
      type: Schema.Types.ObjectId,
      ref: "Cohort",
      required: true,
      index: true,
    },
    date: { type: String, required: true, index: true },
    overrideType: { type: String, enum: OVERRIDE_TYPES, required: true },
    targetSlotId: { type: Schema.Types.ObjectId, ref: "RoutineSlot", default: null },
    startTime: { type: String, default: null },
    endTime: { type: String, default: null },
    courseCode: { type: String, default: "" },
    courseTitle: { type: String, default: "" },
    type: { type: String, enum: SLOT_TYPES, default: null },
    room: { type: String, default: "" },
    teacher: { type: String, default: "" },
    reason: { type: String, required: true, trim: true },
    updatedBy: { type: String, default: "" },
  },
  { timestamps: true, collection: "scheduleoverrides" },
);

scheduleOverrideSchema.index({ cohortId: 1, date: 1 });

export const ScheduleOverrideModel = model<ScheduleOverrideShape>(
  "ScheduleOverride",
  scheduleOverrideSchema,
);
