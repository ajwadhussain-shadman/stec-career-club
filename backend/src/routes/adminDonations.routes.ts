import { Router } from "express";
import { Types } from "mongoose";
import { adminOf } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { idOf } from "../lib/cms.js";
import {
  getOrCreateDonationConfig,
  serializeDonationConfigAdmin,
} from "../lib/donations.js";
import {
  ApiError,
  assertValidObjectId,
  escapeRegex,
  parseOrThrow,
  parsePagination,
} from "../lib/http.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { notifyUsers } from "../lib/notifications.js";
import {
  DONATION_CONFIG_KEY,
  DonationConfigModel,
  type DonationConfigShape,
} from "../models/DonationConfig.js";
import {
  DONATION_STATUSES,
  DonationRecordModel,
  type DonationRecordShape,
} from "../models/DonationRecord.js";
import {
  donationConfigUpdateSchema,
  donationReviewSchema,
} from "../validators/donations.validators.js";

export const adminDonationsRouter: Router = Router();
adminDonationsRouter.use(requireAdmin, requireDatabase);

function serializeDonationRecord(doc: DonationRecordShape) {
  return {
    id: idOf(doc),
    userId: doc.userId ?? null,
    donorName: doc.donorName,
    keepPrivate: doc.keepPrivate !== false,
    donorType: doc.donorType,
    email: doc.email ?? "",
    phone: doc.phone ?? "",
    amount: doc.amount,
    paymentMethodId: doc.paymentMethodId ?? null,
    paymentMethodLabel: doc.paymentMethodLabel ?? "",
    transactionId: doc.transactionId,
    note: doc.note ?? "",
    status: doc.status,
    adminNote: doc.adminNote ?? "",
    verifiedBy: doc.verifiedBy ?? null,
    verifiedAt: doc.verifiedAt instanceof Date ? doc.verifiedAt.toISOString() : null,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : null,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : null,
  };
}

/* ------------------------------ Settings ------------------------------ */

adminDonationsRouter.get("/config", async (_req, res) => {
  const config = await getOrCreateDonationConfig();
  res.status(200).json({ config: serializeDonationConfigAdmin(config) });
});

adminDonationsRouter.put("/config", async (req, res) => {
  const parsed = parseOrThrow(donationConfigUpdateSchema, req.body ?? {});
  const existing = await getOrCreateDonationConfig();
  const existingIds = new Set(existing.paymentMethods.map((method) => String(method._id)));

  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.donationsEnabled !== undefined) {
    update.donationsEnabled = parsed.donationsEnabled;
  }
  if (parsed.pageTitle !== undefined) update.pageTitle = parsed.pageTitle;
  if (parsed.pageIntro !== undefined) update.pageIntro = parsed.pageIntro;
  if (parsed.suggestedAmounts !== undefined) {
    update.suggestedAmounts = parsed.suggestedAmounts;
  }
  if (parsed.paymentMethods !== undefined) {
    update.paymentMethods = parsed.paymentMethods.map((method, index) => ({
      _id:
        method.id && existingIds.has(method.id)
          ? new Types.ObjectId(method.id)
          : new Types.ObjectId(),
      label: method.label,
      type: method.type,
      accountName: method.accountName,
      accountNumber: method.accountNumber,
      branchOrRouting: method.branchOrRouting,
      instructions: method.instructions,
      isActive: method.isActive,
      order: index,
    }));
  }

  const saved = await DonationConfigModel.findOneAndUpdate(
    { key: DONATION_CONFIG_KEY },
    { $set: update },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).lean();

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.DONATION_CONFIG_UPDATED,
    targetEntity: "DonationConfig",
    targetId: DONATION_CONFIG_KEY,
    summary: `Updated donation settings: ${Object.keys(parsed).join(", ")}.`,
  });

  res.status(200).json({
    config: serializeDonationConfigAdmin(saved as unknown as DonationConfigShape | null),
  });
});

/* ---------------------------- Donation records --------------------------- */

adminDonationsRouter.get("/", async (req, res) => {
  const query = req.query as Record<string, unknown>;
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (typeof query.status === "string" && query.status.trim()) {
    const status = query.status.trim();
    if (!(DONATION_STATUSES as readonly string[]).includes(status)) {
      throw new ApiError(400, "VALIDATION_ERROR", "Invalid donation status filter.");
    }
    filter.status = status;
  }
  if (typeof query.search === "string" && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [{ donorName: regex }, { transactionId: regex }];
  }

  const [docs, total, verifiedAgg, verifiedCount, pendingCount] = await Promise.all([
    DonationRecordModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    DonationRecordModel.countDocuments(filter),
    DonationRecordModel.aggregate<{ _id: null; total: number }>([
      { $match: { status: "VERIFIED" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    DonationRecordModel.countDocuments({ status: "VERIFIED" }),
    DonationRecordModel.countDocuments({ status: "PENDING" }),
  ]);

  res.status(200).json({
    items: docs.map((doc) =>
      serializeDonationRecord(doc as unknown as DonationRecordShape),
    ),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    summary: {
      verifiedTotalBdt: Number(verifiedAgg[0]?.total ?? 0),
      verifiedCount,
      pendingCount,
    },
  });
});

adminDonationsRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "donation id");
  const parsed = parseOrThrow(donationReviewSchema, req.body ?? {});
  const existing = await DonationRecordModel.findById(id);
  if (!existing) {
    throw new ApiError(404, "DONATION_NOT_FOUND", "Donation record not found.");
  }
  if (existing.status !== "PENDING") {
    throw new ApiError(
      409,
      "INVALID_REVIEW_STATE",
      "This donation has already been checked. Refresh the page to see its latest status.",
    );
  }

  const actor = adminOf(res);
  existing.status = parsed.status;
  if (parsed.adminNote !== undefined) existing.adminNote = parsed.adminNote;
  existing.verifiedBy = actor.id;
  existing.verifiedAt = new Date();
  await existing.save();

  await writeAuditLog({
    actor,
    action:
      parsed.status === "VERIFIED" ? AUDIT.DONATION_VERIFIED : AUDIT.DONATION_REJECTED,
    targetEntity: "DonationRecord",
    targetId: id,
    summary: `Donation from ${existing.donorName} (BDT ${existing.amount}, Transaction ID ${existing.transactionId}) marked ${parsed.status}.`,
  });
  if (existing.userId && /^[a-f\d]{24}$/i.test(existing.userId)) {
    await notifyUsers({
      recipientUserIds: [existing.userId],
      type: "DONATION_REVIEWED",
      title:
        parsed.status === "VERIFIED"
          ? "Your donation was confirmed"
          : "Donation record updated",
      message:
        parsed.status === "VERIFIED"
          ? `Thank you. Your donation of BDT ${existing.amount.toLocaleString("en-US")} was confirmed.`
          : `Your donation record of BDT ${existing.amount.toLocaleString("en-US")} was reviewed and could not be confirmed.`,
      href: "/donate",
      actorUserId: actor.id,
      dedupeKey: `donation-review:${id}:${parsed.status}`,
    });
  }

  res.status(200).json({
    item: serializeDonationRecord(
      existing.toObject() as unknown as DonationRecordShape,
    ),
  });
});
