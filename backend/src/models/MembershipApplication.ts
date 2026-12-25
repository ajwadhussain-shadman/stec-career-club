import { Schema, model } from "mongoose";
import { DEPARTMENTS, type Department } from "./Cohort.js";

export const MEMBERSHIP_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export interface MembershipApplicationShape {
  userId: string | null;
  name: string;
  email: string;
  phone: string;
  studentId: string;
  department: Department;
  batchLabel: string;
  preferredWing: string;
  motivation: string;
  paymentTxnId: string;
  status: MembershipStatus;
  reviewedBy: string | null;
  reviewNote: string;
  createdAt: Date;
  updatedAt: Date;
}

const membershipApplicationSchema = new Schema<MembershipApplicationShape>(
  {
    userId: { type: String, default: null, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, default: "", trim: true },
    studentId: { type: String, required: true, trim: true, uppercase: true },
    department: { type: String, enum: DEPARTMENTS, required: true },
    batchLabel: { type: String, default: "" },
    preferredWing: { type: String, default: "" },
    motivation: { type: String, default: "" },
    paymentTxnId: { type: String, default: "" },
    status: {
      type: String,
      enum: MEMBERSHIP_STATUSES,
      default: "PENDING",
      index: true,
    },
    reviewedBy: { type: String, default: null },
    reviewNote: { type: String, default: "" },
  },
  { timestamps: true, collection: "membershipapplications" },
);

membershipApplicationSchema.index({ status: 1, createdAt: -1 });

export const MembershipApplicationModel = model<MembershipApplicationShape>(
  "MembershipApplication",
  membershipApplicationSchema,
);
