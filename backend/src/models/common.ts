import { Schema } from "mongoose";

export interface ImageShape {
  url: string;
  publicId: string;
  altText: string;
}

/** Shared `{ url, publicId, altText }` subdocument for single images. */
export function createImageSchema() {
  return new Schema<ImageShape>(
    {
      url: { type: String, required: true },
      publicId: { type: String, required: true },
      altText: { type: String, default: "" },
    },
    { _id: false },
  );
}
