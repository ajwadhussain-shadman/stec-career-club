import { Schema, model } from "mongoose";

export const MEDIA_SECTIONS = ["banner", "campus", "gallery"] as const;
export type MediaSection = (typeof MEDIA_SECTIONS)[number];

export const MEDIA_FIT_MODES = ["cover", "contain"] as const;
export type MediaFitMode = (typeof MEDIA_FIT_MODES)[number];

export interface MediaAssetShape {
  section: MediaSection;
  title: string;
  description: string;
  altText: string;
  /** Raw Cloudinary secure_url. Delivery variants are derived on read. */
  url: string;
  publicId: string;
  /** Banner display style: cover fills the frame; contain shows the full artwork. */
  fitMode: MediaFitMode;
  order: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const mediaAssetSchema = new Schema<MediaAssetShape>(
  {
    section: {
      type: String,
      enum: MEDIA_SECTIONS,
      required: true,
      index: true,
    },
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    altText: { type: String, default: "" },
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    fitMode: { type: String, enum: MEDIA_FIT_MODES, default: "cover" },
    order: { type: Number, default: 0, index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    collection: "mediaassets",
  },
);

mediaAssetSchema.index({ section: 1, order: 1 });
mediaAssetSchema.index({ section: 1, isActive: 1, order: 1 });

export const MediaAssetModel = model<MediaAssetShape>(
  "MediaAsset",
  mediaAssetSchema,
);
