import { Schema, model } from "mongoose";

export const DEPARTMENTS = [
  "YARN",
  "FABRIC",
  "WET_PROCESS",
  "APPAREL",
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export interface GenericRoutineImageShape {
  url: string;
  publicId: string;
  altText: string;
}

export interface GenericRoutineShape {
  image: GenericRoutineImageShape | null;
  driveUrl: string | null;
  label: string;
  note: string;
  updatedAt: Date | null;
  updatedBy: string | null;
}

export interface CohortShape {
  department: Department;
  batchNumber: number;
  batchLabel: string;
  session: string;
  activeLevelTerm: string;
  /** Better Auth user id of the current CR (String(user._id)); handover-safe pointer. */
  crUserId: string | null;
  isActive: boolean;
  /** Official / generic reference routine (photo and/or Google Drive link). */
  genericRoutine?: GenericRoutineShape | null;
  createdAt: Date;
  updatedAt: Date;
}

const genericRoutineImageSchema = new Schema<GenericRoutineImageShape>(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, required: true, trim: true },
    altText: { type: String, default: "", trim: true },
  },
  { _id: false },
);

const genericRoutineSchema = new Schema<GenericRoutineShape>(
  {
    image: { type: genericRoutineImageSchema, default: null },
    driveUrl: { type: String, default: null, trim: true },
    label: { type: String, default: "", trim: true },
    note: { type: String, default: "", trim: true },
    updatedAt: { type: Date, default: null },
    updatedBy: { type: String, default: null },
  },
  { _id: false },
);

const cohortSchema = new Schema<CohortShape>(
  {
    department: { type: String, enum: DEPARTMENTS, required: true },
    batchNumber: { type: Number, required: true, min: 1 },
    batchLabel: { type: String, required: true, trim: true },
    session: { type: String, default: "" },
    activeLevelTerm: { type: String, default: "" },
    crUserId: { type: String, default: null },
    isActive: { type: Boolean, default: true, index: true },
    genericRoutine: {
      type: genericRoutineSchema,
      default: () => ({
        image: null,
        driveUrl: null,
        label: "",
        note: "",
        updatedAt: null,
        updatedBy: null,
      }),
    },
  },
  { timestamps: true, collection: "cohorts" },
);

// Unique (department, batchNumber): one cohort per department per batch.
cohortSchema.index({ department: 1, batchNumber: 1 }, { unique: true });

export const CohortModel = model<CohortShape>("Cohort", cohortSchema);
