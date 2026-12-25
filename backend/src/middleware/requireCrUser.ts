import { Types } from "mongoose";
import { fromNodeHeaders } from "better-auth/node";
import { auth, isAuthConfigured } from "../lib/auth.js";
import { mongoDb } from "../lib/mongo.js";

const CR_ROLES = ["CR", "ADMIN"] as const;
type CrRole = (typeof CR_ROLES)[number];

export interface CrUser {
 id: string;
 name: string;
 email: string;
 image: string | null;
 role: CrRole;
 status: "APPROVED";
 cohortId: string | null;
}

interface RawCrUser {
 _id: Types.ObjectId;
 name?: string | null;
 email?: string | null;
 image?: string | null;
 role?: string | null;
 status?: string | null;
 cohortId?: string | null;
}

export function crUserOf(res: import("express").Response): CrUser {
 const user = res.locals.crUser as CrUser | undefined;
 if (!user) {
  throw new Error("CR user missing from request context.");
 }
 return user;
}

/**
 * Strict guard for every /api/cr/* route. Requires an APPROVED account with
 * role CR or ADMIN. A plain STUDENT gets 403; signed-out requests get 401.
 */
export async function requireCrUser(
 req: import("express").Request,
 res: import("express").Response,
 next: import("express").NextFunction,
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
   message: "Please sign in with Google to open the CR panel.",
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
  .collection<RawCrUser>("user")
  .findOne({ _id: new Types.ObjectId(session.user.id) });

 if (!raw) {
  res.status(401).json({
   error: "UNAUTHORIZED",
   message: "Your account could not be found. Please sign in again.",
  });
  return;
 }

 if ((raw.status ?? "PENDING") !== "APPROVED") {
  res.status(403).json({
   error: "FORBIDDEN",
   message: "Your account needs approval before you can open the CR panel.",
  });
  return;
 }

 const role = (raw.role ?? "STUDENT") as CrRole;
 if (!(CR_ROLES as readonly string[]).includes(role)) {
  res.status(403).json({
   error: "FORBIDDEN",
   message: "This area is only for Class Representatives and club admins.",
  });
  return;
 }

 res.locals.crUser = {
  id: String(raw._id),
  name: String(raw.name ?? session.user.name ?? ""),
  email: String(raw.email ?? session.user.email ?? ""),
  image: raw.image ? String(raw.image) : null,
  role,
  status: "APPROVED",
  cohortId: raw.cohortId ? String(raw.cohortId) : null,
 } satisfies CrUser;

 next();
}
