import { Schema, Types, model } from "mongoose";

export const DONATION_PAYMENT_TYPES = [
  "bkash",
  "nagad",
  "rocket",
  "bank",
  "other",
] as const;
export type DonationPaymentType = (typeof DONATION_PAYMENT_TYPES)[number];

export const DEFAULT_SUGGESTED_DONATION_AMOUNTS = [100, 250, 500, 1000] as const;

export interface DonationPaymentMethodShape {
  _id: Types.ObjectId;
  label: string;
  type: DonationPaymentType;
  accountName: string;
  accountNumber: string;
  branchOrRouting: string;
  instructions: string;
  isActive: boolean;
  order: number;
}

export interface DonationConfigShape {
  key: string;
  donationsEnabled: boolean;
  pageTitle: string;
  pageIntro: string;
  suggestedAmounts: number[];
  paymentMethods: DonationPaymentMethodShape[];
  createdAt: Date;
  updatedAt: Date;
}

const paymentMethodSchema = new Schema<DonationPaymentMethodShape>(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    type: { type: String, enum: DONATION_PAYMENT_TYPES, required: true },
    accountName: { type: String, default: "", trim: true, maxlength: 120 },
    accountNumber: { type: String, default: "", trim: true, maxlength: 80 },
    branchOrRouting: { type: String, default: "", trim: true, maxlength: 120 },
    instructions: { type: String, default: "", trim: true, maxlength: 600 },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0, min: 0 },
  },
  { _id: true },
);

const donationConfigSchema = new Schema<DonationConfigShape>(
  {
    // Singleton document, separate from SiteContent so donation settings live
    // with /admin/donations instead of the homepage copy screen.
    key: { type: String, default: "singleton", unique: true, immutable: true },
    donationsEnabled: { type: Boolean, default: true },
    pageTitle: { type: String, default: "", trim: true, maxlength: 160 },
    pageIntro: { type: String, default: "", trim: true, maxlength: 1000 },
    suggestedAmounts: {
      type: [Number],
      default: () => [...DEFAULT_SUGGESTED_DONATION_AMOUNTS],
    },
    // Deliberately empty until an Admin adds real payment numbers.
    paymentMethods: { type: [paymentMethodSchema], default: [] },
  },
  {
    timestamps: true,
    collection: "donationconfigs",
    minimize: false,
  },
);

export const DONATION_CONFIG_KEY = "singleton";

export const DonationConfigModel = model<DonationConfigShape>(
  "DonationConfig",
  donationConfigSchema,
);
