import { Schema, model, type Types } from "mongoose";
import { DEPARTMENTS, type Department } from "./Cohort.js";
import { createImageSchema, type ImageShape } from "./common.js";

export const TOP_RESULT_ENTRY_TYPES = ["STUDENT", "RESULT_CARD"] as const;
export type TopResultEntryType = (typeof TOP_RESULT_ENTRY_TYPES)[number];

export const TOP_RESULT_VISIBILITIES = ["PUBLIC", "STUDENTS_ONLY"] as const;
export type TopResultVisibility = (typeof TOP_RESULT_VISIBILITIES)[number];

export const TOP_RESULT_POSTER_ROLES = ["ADMIN", "CR"] as const;
export type TopResultPosterRole = (typeof TOP_RESULT_POSTER_ROLES)[number];

export interface TopResultShape {
  entryType: TopResultEntryType;
  studentName: string;
  title: string;
  department: Department;
  cohortId: Types.ObjectId | null;
  batchLabel: string;
  levelTerm: string;
  rankLabel: string;
  /** Formatted to two decimals, or "" when omitted. */
  gpa: string;
  note: string;
  photo: ImageShape | null;
  visibility: TopResultVisibility;
  isActive: boolean;
  displayOrder: number;
  postedBy: Types.ObjectId;
  postedByRole: TopResultPosterRole;
  createdAt: Date;
  updatedAt: Date;
}

const topResultSchema = new Schema<TopResultShape>(
  {
    entryType: {
      type: String,
      enum: TOP_RESULT_ENTRY_TYPES,
      required: true,
      index: true,
    },
    studentName: { type: String, default: "" },
    title: { type: String, default: "" },
    department: { type: String, enum: DEPARTMENTS, required: true, index: true },
    cohortId: { type: Schema.Types.ObjectId, ref: "Cohort", default: null, index: true },
    batchLabel: { type: String, default: "" },
    levelTerm: { type: String, required: true, trim: true, index: true },
    rankLabel: { type: String, default: "" },
    gpa: { type: String, default: "" },
    note: { type: String, default: "" },
    photo: { type: createImageSchema(), default: null },
    visibility: {
      type: String,
      enum: TOP_RESULT_VISIBILITIES,
      default: "PUBLIC",
      index: true,
    },
    isActive: { type: Boolean, default: true, index: true },
    displayOrder: { type: Number, default: 0, index: true },
    postedBy: { type: Schema.Types.ObjectId, ref: "user", required: true, index: true },
    postedByRole: { type: String, enum: TOP_RESULT_POSTER_ROLES, required: true },
  },
  { timestamps: true, collection: "topresults" },
);

topResultSchema.index({ isActive: 1, visibility: 1, department: 1, displayOrder: 1 });
topResultSchema.index({ cohortId: 1, displayOrder: 1, createdAt: -1 });

export const TopResultModel = model<TopResultShape>("TopResult", topResultSchema);
