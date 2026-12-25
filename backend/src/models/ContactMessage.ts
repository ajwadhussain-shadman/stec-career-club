import { Schema, model } from "mongoose";

export interface ContactMessageShape {
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  isHandled: boolean;
  handledBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const contactMessageSchema = new Schema<ContactMessageShape>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, default: "", trim: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false, index: true },
    isHandled: { type: Boolean, default: false, index: true },
    handledBy: { type: String, default: null },
  },
  { timestamps: true, collection: "contactmessages" },
);

contactMessageSchema.index({ createdAt: -1 });

export const ContactMessageModel = model<ContactMessageShape>(
  "ContactMessage",
  contactMessageSchema,
);
