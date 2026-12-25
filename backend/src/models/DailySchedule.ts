import { Schema, model, type Types } from "mongoose";

export const DAILY_SCHEDULE_STATUSES = ["CONFIRMED", "OFF_DAY"] as const;
export type DailyScheduleStoredStatus = (typeof DAILY_SCHEDULE_STATUSES)[number];

export const DAILY_CLASS_STATUSES = [
  "SCHEDULED",
  "CANCELLED",
  "ROOM_CHANGED",
  "RESCHEDULED",
  "EXTRA_CLASS",
] as const;
export type DailyClassStatus = (typeof DAILY_CLASS_STATUSES)[number];

export interface DailyClassShape {
  courseCode: string;
  courseName: string;
  teacherName: string;
  room: string;
  /** Zero-padded 24-hour "HH:mm" in Asia/Dhaka. */
  startTime: string;
  endTime: string;
  note: string;
  classStatus: DailyClassStatus;
}

export interface DailyScheduleShape {
  cohortId: Types.ObjectId;
  /** Exact "YYYY-MM-DD" calendar date in Asia/Dhaka. */
  date: string;
  status: DailyScheduleStoredStatus;
  offDayReason: string;
  classes: DailyClassShape[];
  generalNote: string;
  publishedAt: Date;
  updatedBy: string;
  updatedByName: string;
  updatedByRole: "CR" | "ADMIN";
  createdAt: Date;
  updatedAt: Date;
}

const dailyClassSchema = new Schema<DailyClassShape>(
  {
    courseCode: { type: String, default: "", trim: true, uppercase: true },
    courseName: { type: String, required: true, trim: true },
    teacherName: { type: String, default: "", trim: true },
    room: { type: String, default: "", trim: true },
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
    note: { type: String, default: "", trim: true },
    classStatus: {
      type: String,
      enum: DAILY_CLASS_STATUSES,
      default: "SCHEDULED",
    },
  },
  { _id: true },
);

const dailyScheduleSchema = new Schema<DailyScheduleShape>(
  {
    cohortId: {
      type: Schema.Types.ObjectId,
      ref: "Cohort",
      required: true,
      index: true,
    },
    date: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: DAILY_SCHEDULE_STATUSES,
      required: true,
    },
    offDayReason: { type: String, default: "", trim: true },
    classes: { type: [dailyClassSchema], default: [] },
    generalNote: { type: String, default: "", trim: true },
    publishedAt: { type: Date, default: Date.now },
    updatedBy: { type: String, default: "" },
    updatedByName: { type: String, default: "" },
    updatedByRole: { type: String, enum: ["CR", "ADMIN"], default: "CR" },
  },
  { timestamps: true, collection: "dailyschedules" },
);

// One confirmed schedule per batch per Dhaka calendar date.
dailyScheduleSchema.index({ cohortId: 1, date: 1 }, { unique: true });

export const DailyScheduleModel = model<DailyScheduleShape>(
  "DailySchedule",
  dailyScheduleSchema,
);
