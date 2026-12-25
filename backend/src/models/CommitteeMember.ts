import { Schema, model } from "mongoose";
import { createImageSchema, type ImageShape } from "./common.js";

const LEGACY_LEADERSHIP_GROUP_LABELS: Record<string, string> = {
  ADVISOR: "Advisor",
  FOUNDER: "Founder",
  EXECUTIVE: "Executive Committee",
};

/**
 * Maps legacy enum-like stored values to their display labels while keeping
 * any free-text Role in Club value exactly as typed.
 */
export function leaderGroupDisplayName(value: unknown): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) return "";
  return LEGACY_LEADERSHIP_GROUP_LABELS[trimmed] ?? trimmed;
}

export interface CommitteeMemberShape {
  name: string;
  /** Free-text Role in Club. Legacy ADVISOR/FOUNDER/EXECUTIVE values display mapped. */
  group: string;
  studentName: string;
  /** Position Title — required alongside Full Name. */
  roleTitle: string;
  wing: string;
  department: string;
  batchLabel: string;
  bio: string;
  /** Short message shown on the homepage showcase card. */
  shortQuote: string;
  /** 4:5 portrait; null renders a monogram placeholder on the homepage. */
  photo: ImageShape | null;
  /** Optional ready-made card graphic; takes visual precedence on cards. */
  cardImage: ImageShape | null;
  linkedinUrl: string;
  email: string;
  tenureLabel: string;
  displayOrder: number;
  isActive: boolean;
  /** Whether this person appears in the public homepage showcase. */
  showOnHome: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const committeeMemberSchema = new Schema<CommitteeMemberShape>(
  {
    name: { type: String, required: true, trim: true },
    group: { type: String, default: "", trim: true, maxlength: 80, index: true },
    roleTitle: { type: String, required: true, trim: true },
    wing: { type: String, default: "", trim: true },
    department: { type: String, default: "", trim: true },
    batchLabel: { type: String, default: "", trim: true },
    bio: { type: String, default: "" },
    shortQuote: { type: String, default: "" },
    photo: { type: createImageSchema(), default: null },
    cardImage: { type: createImageSchema(), default: null },
    linkedinUrl: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true },
    tenureLabel: { type: String, default: "", trim: true },
    displayOrder: { type: Number, default: 0, index: true },
    isActive: { type: Boolean, default: true, index: true },
    showOnHome: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, collection: "committeemembers" },
);

committeeMemberSchema.index({ group: 1, isActive: 1, displayOrder: 1 });

export const CommitteeMemberModel = model<CommitteeMemberShape>(
  "CommitteeMember",
  committeeMemberSchema,
);
