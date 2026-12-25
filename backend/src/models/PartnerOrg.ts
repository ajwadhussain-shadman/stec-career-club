import { Schema, model } from "mongoose";
import { createImageSchema, type ImageShape } from "./common.js";

export const PARTNER_TYPES = ["CLUB", "ASSOCIATION", "CORPORATE", "MOU"] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];

export interface PartnerOrgShape {
  name: string;
  type: PartnerType;
  logo: ImageShape | null;
  websiteUrl: string;
  description: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const partnerOrgSchema = new Schema<PartnerOrgShape>(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: PARTNER_TYPES, default: "CLUB", index: true },
    logo: { type: createImageSchema(), default: null },
    websiteUrl: { type: String, default: "" },
    description: { type: String, default: "" },
    displayOrder: { type: Number, default: 0, index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, collection: "partnerorgs" },
);

partnerOrgSchema.index({ isActive: 1, displayOrder: 1 });

export const PartnerOrgModel = model<PartnerOrgShape>(
  "PartnerOrg",
  partnerOrgSchema,
);
