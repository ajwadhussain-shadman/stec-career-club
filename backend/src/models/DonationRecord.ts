import { Schema, model } from "mongoose";

export const DONATION_DONOR_TYPES = [
  "STUDENT",
  "ALUMNI",
  "FACULTY",
  "GUEST_SPONSOR",
] as const;
export type DonationDonorType = (typeof DONATION_DONOR_TYPES)[number];

export const DONATION_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;
export type DonationStatus = (typeof DONATION_STATUSES)[number];

export interface DonationRecordShape {
  userId: string | null;
  donorName: string;
  keepPrivate: boolean;
  donorType: DonationDonorType;
  email: string;
  phone: string;
  amount: number;
  paymentMethodId: string | null;
  paymentMethodLabel: string;
  transactionId: string;
  note: string;
  status: DonationStatus;
  adminNote: string;
  verifiedBy: string | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const donationRecordSchema = new Schema<DonationRecordShape>(
  {
    userId: { type: String, default: null, index: true },
    donorName: { type: String, required: true, trim: true, maxlength: 120 },
    keepPrivate: { type: Boolean, default: true },
    donorType: {
      type: String,
      enum: DONATION_DONOR_TYPES,
      required: true,
    },
    email: { type: String, default: "", trim: true, lowercase: true },
    phone: { type: String, default: "", trim: true },
    amount: { type: Number, required: true, min: 1, max: 1_000_000 },
    paymentMethodId: { type: String, default: null },
    paymentMethodLabel: { type: String, default: "", trim: true, maxlength: 120 },
    // Normalized uppercase/trimmed so reference numbers stay exact and unique.
    transactionId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 120,
      unique: true,
    },
    note: { type: String, default: "", trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: DONATION_STATUSES,
      default: "PENDING",
      index: true,
    },
    adminNote: { type: String, default: "", trim: true, maxlength: 1000 },
    verifiedBy: { type: String, default: null },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "donationrecords" },
);

donationRecordSchema.index({ status: 1, createdAt: -1 });
donationRecordSchema.index({ createdAt: -1 });

export const DonationRecordModel = model<DonationRecordShape>(
  "DonationRecord",
  donationRecordSchema,
);
