import { Router } from "express";
import { Types } from "mongoose";
import { adminOf } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { serializeMembership } from "../lib/cms.js";
import {
  ApiError,
  assertValidObjectId,
  escapeRegex,
  parseOrThrow,
  parsePagination,
} from "../lib/http.js";
import { mongoDb } from "../lib/mongo.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import {
  MembershipApplicationModel,
  MEMBERSHIP_STATUSES,
  type MembershipApplicationShape,
} from "../models/MembershipApplication.js";
import { membershipUpdateSchema } from "../validators/admin.validators.js";

export const adminMembershipsRouter: Router = Router();
adminMembershipsRouter.use(requireAdmin, requireDatabase);

adminMembershipsRouter.get("/", async (req, res) => {
  const query = req.query as Record<string, unknown>;
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (typeof query.status === "string" && query.status.trim()) {
    const status = query.status.trim();
    if (!(MEMBERSHIP_STATUSES as readonly string[]).includes(status)) {
      throw new ApiError(400, "VALIDATION_ERROR", "Invalid membership status filter.");
    }
    filter.status = status;
  }
  if (typeof query.search === "string" && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [{ name: regex }, { email: regex }, { studentId: regex }];
  }

  const [docs, total] = await Promise.all([
    MembershipApplicationModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MembershipApplicationModel.countDocuments(filter),
  ]);

  res.status(200).json({
    items: docs.map((doc) => serializeMembership(doc as unknown as MembershipApplicationShape)),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

adminMembershipsRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "membership id");
  const parsed = parseOrThrow(membershipUpdateSchema, req.body ?? {});
  const actor = adminOf(res);

  const existing = await MembershipApplicationModel.findById(id);
  if (!existing) throw new ApiError(404, "MEMBERSHIP_NOT_FOUND", "Membership application not found.");

  existing.status = parsed.status;
  existing.reviewedBy = actor.id;
  if (parsed.reviewNote !== undefined) existing.reviewNote = parsed.reviewNote;
  await existing.save();

  let userSynced = false;
  if (parsed.status === "APPROVED" && existing.userId && Types.ObjectId.isValid(existing.userId)) {
    const result = await mongoDb.collection("user").updateOne(
      { _id: new Types.ObjectId(existing.userId) },
      { $set: { isClubMember: true, updatedAt: new Date() } },
    );
    userSynced = result.matchedCount > 0;
  }

  await writeAuditLog({
    actor,
    action: AUDIT.MEMBERSHIP_UPDATED,
    targetEntity: "MembershipApplication",
    targetId: id,
    summary: `Membership for ${existing.name} (${existing.email}) set to ${parsed.status}${userSynced ? "; linked user marked isClubMember=true" : ""}.`,
  });

  res.status(200).json({
    item: serializeMembership(existing.toObject() as unknown as MembershipApplicationShape),
    userSynced,
  });
});
