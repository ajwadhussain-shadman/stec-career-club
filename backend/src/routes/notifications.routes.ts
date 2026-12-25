import { Router, type NextFunction, type Request, type Response } from "express";
import { Types } from "mongoose";
import { fromNodeHeaders } from "better-auth/node";
import { auth, isAuthConfigured } from "../lib/auth.js";
import { ApiError, parseOrThrow } from "../lib/http.js";
import { mongoDb } from "../lib/mongo.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { NotificationModel, type NotificationShape } from "../models/Notification.js";
import { notificationListQuerySchema } from "../validators/notification.validators.js";

interface NotificationUser {
  id: string;
  status: string;
  role: string;
}

interface RawNotificationUser {
  _id: Types.ObjectId;
  status?: string | null;
  role?: string | null;
}

function notificationUserOf(res: Response): NotificationUser {
  const user = res.locals.notificationUser as NotificationUser | undefined;
  if (!user) throw new ApiError(401, "UNAUTHORIZED", "Please sign in to see your notifications.");
  return user;
}

async function requireNotificationUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!isAuthConfigured()) {
    res.status(503).json({
      error: "AUTH_NOT_CONFIGURED",
      message: "Sign-in is not set up yet. Ask the developer to finish setting up login.",
    });
    return;
  }
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session) {
    res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Please sign in to see your notifications.",
    });
    return;
  }
  if (!/^[a-f\d]{24}$/i.test(session.user.id)) {
    res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Your session is not linked to a valid account. Please sign in again.",
    });
    return;
  }
  const raw = await mongoDb
    .collection<RawNotificationUser>("user")
    .findOne(
      { _id: new Types.ObjectId(session.user.id) },
      { projection: { status: 1, role: 1 } },
    );
  if (!raw) {
    res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Your account could not be found. Please sign in again.",
    });
    return;
  }
  res.locals.notificationUser = {
    id: String(raw._id),
    status: String(raw.status ?? "PENDING"),
    role: String(raw.role ?? "STUDENT"),
  } satisfies NotificationUser;
  next();
}

function visibilityFilter(user: NotificationUser): Record<string, unknown> {
  return user.status === "APPROVED" ? {} : { category: "ACCOUNT" };
}

function serializeNotification(doc: NotificationShape & { _id: Types.ObjectId }) {
  return {
    id: String(doc._id),
    type: doc.type,
    category: doc.category,
    title: doc.title,
    message: doc.message,
    href: doc.href,
    isRead: Boolean(doc.isRead),
    readAt: doc.readAt instanceof Date ? doc.readAt.toISOString() : null,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : null,
  };
}

export const notificationsRouter: Router = Router();
notificationsRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
notificationsRouter.use(requireDatabase, requireNotificationUser);

notificationsRouter.get("/", async (req, res) => {
  const user = notificationUserOf(res);
  const query = parseOrThrow(notificationListQuerySchema, req.query ?? {});
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const baseFilter: Record<string, unknown> = {
    recipientUserId: new Types.ObjectId(user.id),
    ...visibilityFilter(user),
  };
  const filter: Record<string, unknown> = { ...baseFilter };
  if (query.unreadOnly === "true") filter.isRead = false;

  const [docs, total, unreadCount] = await Promise.all([
    NotificationModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit + 1)
      .lean(),
    NotificationModel.countDocuments(filter),
    NotificationModel.countDocuments({ ...baseFilter, isRead: false }),
  ]);
  const hasMore = docs.length > limit;
  const items = docs.slice(0, limit).map((doc) =>
    serializeNotification(doc as unknown as NotificationShape & { _id: Types.ObjectId }),
  );
  res.status(200).json({ items, unreadCount, total, page, hasMore });
});

notificationsRouter.get("/unread-count", async (_req, res) => {
  const user = notificationUserOf(res);
  const unreadCount = await NotificationModel.countDocuments({
    recipientUserId: new Types.ObjectId(user.id),
    ...visibilityFilter(user),
    isRead: false,
  });
  res.status(200).json({ unreadCount });
});

notificationsRouter.patch("/read-all", async (_req, res) => {
  const user = notificationUserOf(res);
  const result = await NotificationModel.updateMany(
    {
      recipientUserId: new Types.ObjectId(user.id),
      ...visibilityFilter(user),
      isRead: false,
    },
    { $set: { isRead: true, readAt: new Date() } },
  );
  res.status(200).json({ updatedCount: result.modifiedCount });
});

notificationsRouter.patch("/:id/read", async (req, res) => {
  const user = notificationUserOf(res);
  const id = String(req.params.id ?? "");
  if (!/^[a-f\d]{24}$/i.test(id)) {
    throw new ApiError(404, "NOTIFICATION_NOT_FOUND", "Notification not found.");
  }
  const updated = await NotificationModel.findOneAndUpdate(
    {
      _id: new Types.ObjectId(id),
      recipientUserId: new Types.ObjectId(user.id),
      ...visibilityFilter(user),
    },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true },
  ).lean();
  if (!updated) {
    throw new ApiError(404, "NOTIFICATION_NOT_FOUND", "Notification not found.");
  }
  res.status(200).json({
    success: true,
    item: serializeNotification(
      updated as unknown as NotificationShape & { _id: Types.ObjectId },
    ),
  });
});
