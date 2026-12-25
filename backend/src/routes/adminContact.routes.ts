import { Router } from "express";
import { adminOf } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { serializeContactMessage } from "../lib/cms.js";
import {
  ApiError,
  assertValidObjectId,
  escapeRegex,
  parseOrThrow,
  parsePagination,
} from "../lib/http.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { ContactMessageModel, type ContactMessageShape } from "../models/ContactMessage.js";
import { contactUpdateSchema } from "../validators/admin.validators.js";

export const adminContactRouter: Router = Router();
adminContactRouter.use(requireAdmin, requireDatabase);

adminContactRouter.get("/", async (req, res) => {
  const query = req.query as Record<string, unknown>;
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (typeof query.isRead === "string" && query.isRead.trim()) {
    filter.isRead = query.isRead.trim() === "true";
  }
  if (typeof query.isHandled === "string" && query.isHandled.trim()) {
    filter.isHandled = query.isHandled.trim() === "true";
  }
  if (typeof query.search === "string" && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [{ name: regex }, { email: regex }, { subject: regex }, { message: regex }];
  }

  const [docs, total] = await Promise.all([
    ContactMessageModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ContactMessageModel.countDocuments(filter),
  ]);

  res.status(200).json({
    items: docs.map((doc) => serializeContactMessage(doc as unknown as ContactMessageShape)),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

adminContactRouter.patch("/:id", async (req, res) => {
  const id = assertValidObjectId(String(req.params.id ?? ""), "contact message id");
  const parsed = parseOrThrow(contactUpdateSchema, req.body ?? {});
  const actor = adminOf(res);

  const update: Record<string, unknown> = { ...parsed };
  if (parsed.isHandled === true) update.handledBy = actor.id;
  if (parsed.isHandled === false) update.handledBy = null;

  const updated = await ContactMessageModel.findByIdAndUpdate(
    id,
    { $set: update },
    { new: true, runValidators: true },
  ).lean();
  if (!updated) throw new ApiError(404, "CONTACT_NOT_FOUND", "Contact message not found.");

  await writeAuditLog({
    actor,
    action: AUDIT.CONTACT_UPDATED,
    targetEntity: "ContactMessage",
    targetId: id,
    summary: `Contact message from ${updated.email} updated (${Object.keys(parsed).join(", ")}).`,
  });

  res.status(200).json({
    item: serializeContactMessage(updated as unknown as ContactMessageShape),
  });
});
