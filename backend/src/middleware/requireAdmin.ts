import type { Request, Response, NextFunction } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth, isAuthConfigured } from "../lib/auth.js";

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: "ADMIN";
  status: "APPROVED";
}

/**
 * Strict Admin guard for every /api/admin/* CMS route.
 * Checks the Better Auth session, then requires role === "ADMIN" AND
 * status === "APPROVED" from the database-backed session user.
 */
export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!isAuthConfigured()) {
    res.status(503).json({
      error: "AUTH_NOT_CONFIGURED",
      message:
        "Auth is not configured yet. Fill in MONGODB_URI and the Better Auth values in backend/.env, then restart the server.",
    });
    return;
  }

  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) {
    res.status(401).json({
      error: "UNAUTHORIZED",
      message: "You must be signed in as an administrator.",
    });
    return;
  }

  // The base session user type does not include Better Auth additionalFields.
  const user = session.user as typeof session.user & {
    role?: string;
    status?: string;
  };

  if (user.role !== "ADMIN" || user.status !== "APPROVED") {
    res.status(403).json({
      error: "FORBIDDEN",
      message: "Admin access requires role ADMIN and status APPROVED.",
    });
    return;
  }

  res.locals.adminUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: "ADMIN",
    status: "APPROVED",
  } satisfies AdminUser;

  next();
}
