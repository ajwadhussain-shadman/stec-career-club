import type { Request, Response, NextFunction } from "express";
import { Types } from "mongoose";
import { fromNodeHeaders } from "better-auth/node";
import { auth, isAuthConfigured } from "../lib/auth.js";
import { mongoDb } from "../lib/mongo.js";

const ALLOWED_PORTAL_ROLES = ["STUDENT", "CR", "ADMIN"] as const;
type PortalRole = (typeof ALLOWED_PORTAL_ROLES)[number];

export interface PortalUser {
 id: string;
 name: string;
 email: string;
 image: string | null;
 role: PortalRole;
 status: "APPROVED";
 cohortId: string | null;
 department: string | null;
 batchLabel: string | null;
 studentId: string | null;
 phone: string | null;
 isClubMember: boolean;
}

interface RawPortalUser {
 _id: Types.ObjectId;
 name?: string | null;
 email?: string | null;
 image?: string | null;
 role?: string | null;
 status?: string | null;
 cohortId?: string | null;
 department?: string | null;
 batchLabel?: string | null;
 studentId?: string | null;
 phone?: string | null;
 isClubMember?: boolean;
}

export function portalUserOf(res: Response): PortalUser {
 const user = res.locals.portalUser as PortalUser | undefined;
 if (!user) {
  throw new Error("Portal user missing from request context.");
 }
 return user;
}

/**
 * Strict guard for every /api/portal/* route. Checks the Better Auth session
 * and the database-backed user record; only APPROVED STUDENT, CR or ADMIN
 * accounts may continue. Never trusts role/status/cohortId from request input.
 */
export async function requirePortalUser(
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
   message: "Please sign in with Google to open your student portal.",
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
  .collection<RawPortalUser>("user")
  .findOne({ _id: new Types.ObjectId(session.user.id) });

 if (!raw) {
  res.status(401).json({
   error: "UNAUTHORIZED",
   message: "Your account could not be found. Please sign in again.",
  });
  return;
 }

 const status = raw.status ?? "PENDING";
 if (status !== "APPROVED") {
  res.status(403).json({
   error: "FORBIDDEN",
   message:
    status === "REJECTED"
     ? "Your sign-up was not approved. Open the Join page to update your details."
     : "Your account is still waiting for approval. You can open the portal once a CR or Admin approves it.",
  });
  return;
 }

 const role = (raw.role ?? "STUDENT") as PortalRole;
 if (!(ALLOWED_PORTAL_ROLES as readonly string[]).includes(role)) {
  res.status(403).json({
   error: "FORBIDDEN",
   message: "This account cannot open the student portal.",
  });
  return;
 }

 res.locals.portalUser = {
  id: String(raw._id),
  name: String(raw.name ?? session.user.name ?? ""),
  email: String(raw.email ?? session.user.email ?? ""),
  image: raw.image ? String(raw.image) : null,
  role,
  status: "APPROVED",
  cohortId: raw.cohortId ? String(raw.cohortId) : null,
  department: raw.department ? String(raw.department) : null,
  batchLabel: raw.batchLabel ? String(raw.batchLabel) : null,
  studentId: raw.studentId ? String(raw.studentId) : null,
  phone: raw.phone ? String(raw.phone) : null,
  isClubMember: true,
 } satisfies PortalUser;

 next();
}
