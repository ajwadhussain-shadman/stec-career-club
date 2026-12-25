import { Schema, model, type Types } from "mongoose";

export const DAYS = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"] as const;
export type DayOfWeek = (typeof DAYS)[number];

export const SLOT_TYPES = ["THEORY", "LAB", "SEMINAR", "TUTORIAL", "OTHER"] as const;
export type SlotType = (typeof SLOT_TYPES)[number];

export interface RoutineSlotShape {
  cohortId: Types.ObjectId;
  dayOfWeek: DayOfWeek;
  /** Zero-padded 24-hour "HH:mm" in Asia/Dhaka. */
  startTime: string;
  endTime: string;
  courseCode: string;
  courseTitle: string;
  type: SlotType;
  room: string;
  teacher: string;
  note: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const routineSlotSchema = new Schema<RoutineSlotShape>(
  {
    cohortId: {
      type: Schema.Types.ObjectId,
      ref: "Cohort",
      required: true,
      index: true,
    },
    dayOfWeek: { type: String, enum: DAYS, required: true, index: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    courseCode: { type: String, required: true, uppercase: true, trim: true },
    courseTitle: { type: String, required: true, trim: true },
    type: { type: String, enum: SLOT_TYPES, default: "THEORY" },
    room: { type: String, default: "" },
    teacher: { type: String, default: "" },
    note: { type: String, default: "" },
    updatedBy: { type: String, default: "" },
  },
  { timestamps: true, collection: "routineslots" },
);

routineSlotSchema.index({ cohortId: 1, dayOfWeek: 1, startTime: 1 });

export const RoutineSlotModel = model<RoutineSlotShape>(
  "RoutineSlot",
  routineSlotSchema,
);
