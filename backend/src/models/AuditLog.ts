import { Schema, model } from "mongoose";

/** Append-only audit trail. No update/delete endpoints expose this collection. */
export interface AuditLogShape {
  actorId: string;
  actorRole: string;
  action: string;
  targetEntity: string;
  targetId: string;
  targetCohortId: string | null;
  summary: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<AuditLogShape>(
  {
    actorId: { type: String, required: true, index: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    targetEntity: { type: String, required: true },
    targetId: { type: String, default: "" },
    targetCohortId: { type: String, default: null, index: true },
    summary: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "auditlogs", timestamps: false },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ targetCohortId: 1, createdAt: -1 });

export const AuditLogModel = model<AuditLogShape>("AuditLog", auditLogSchema);
