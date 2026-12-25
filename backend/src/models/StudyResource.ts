import { Schema, model, type Types } from "mongoose";
import { DEPARTMENTS } from "./Cohort.js";

export const RESOURCE_KINDS = ["NOTE", "QUESTION"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export const RESOURCE_DEPARTMENTS = [...DEPARTMENTS, "COMMON"] as const;
export type ResourceDepartment = (typeof RESOURCE_DEPARTMENTS)[number];

export const EXAM_TYPES = [
  "TERM_TEST",
  "MID",
  "FINAL",
  "QUIZ",
  "LAB_FINAL",
  "OTHER",
] as const;
export type ExamType = (typeof EXAM_TYPES)[number];

export const RESOURCE_VISIBILITIES = [
  "COHORT",
  "DEPARTMENT",
  "ALL_STUDENTS",
] as const;
export type ResourceVisibility = (typeof RESOURCE_VISIBILITIES)[number];

export const DRIVE_TYPES = ["FILE", "FOLDER", "DOC", "SHEET", "SLIDES"] as const;
export type DriveType = (typeof DRIVE_TYPES)[number];

export const POSTER_ROLES = ["CR", "ADMIN"] as const;
export type PosterRole = (typeof POSTER_ROLES)[number];

export interface StudyResourceShape {
  kind: ResourceKind;
  title: string;
  description: string;
  department: ResourceDepartment;
  levelTerm: string;
  courseCode: string;
  courseTitle: string;
  examType: ExamType | null;
  examYear: number | null;
  batchLabel: string;
  /** Strictly an HTTPS drive.google.com / docs.google.com link. */
  driveUrl: string;
  driveType: DriveType;
  driveId: string;
  resourceKey: string | null;
  cohortId: Types.ObjectId;
  visibility: ResourceVisibility;
  postedBy: string;
  posterRole: PosterRole;
  brokenReportCount: number;
  needsCheck: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const studyResourceSchema = new Schema<StudyResourceShape>(
  {
    kind: { type: String, enum: RESOURCE_KINDS, required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    department: { type: String, enum: RESOURCE_DEPARTMENTS, required: true },
    levelTerm: { type: String, required: true, trim: true, index: true },
    courseCode: { type: String, required: true, trim: true, uppercase: true, index: true },
    courseTitle: { type: String, required: true, trim: true },
    examType: { type: String, enum: EXAM_TYPES, default: null },
    examYear: { type: Number, default: null },
    batchLabel: { type: String, default: "" },
    driveUrl: { type: String, required: true },
    driveType: { type: String, enum: DRIVE_TYPES, required: true },
    driveId: { type: String, required: true },
    resourceKey: { type: String, default: null },
    cohortId: { type: Schema.Types.ObjectId, ref: "Cohort", required: true, index: true },
    visibility: {
      type: String,
      enum: RESOURCE_VISIBILITIES,
      default: "COHORT",
      index: true,
    },
    postedBy: { type: String, default: "" },
    posterRole: { type: String, enum: POSTER_ROLES, default: "ADMIN" },
    brokenReportCount: { type: Number, default: 0 },
    needsCheck: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, collection: "studyresources" },
);

studyResourceSchema.index({ kind: 1, department: 1, levelTerm: 1, visibility: 1 });
studyResourceSchema.index({ needsCheck: 1, updatedAt: -1 });

export const StudyResourceModel = model<StudyResourceShape>(
  "StudyResource",
  studyResourceSchema,
);
