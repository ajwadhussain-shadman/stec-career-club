import { Router } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth, isAuthConfigured } from "../lib/auth.js";

export const meRouter: Router = Router();

/**
 * Protected test route: returns the signed-in user (including the custom
 * role / status / cohortId / studentId / isClubMember fields) or 401.
 */
meRouter.get("/", async (req, res) => {
  if (!isAuthConfigured()) {
    res.status(503).json({
      error: "AUTH_NOT_CONFIGURED",
      message:
        "Auth is not configured yet. Fill in MONGODB_URI in backend/.env, then restart the server.",
    });
    return;
  }

  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) {
    res.status(401).json({
      error: "UNAUTHORIZED",
      message: "You are not signed in.",
    });
    return;
  }

  res.status(200).json({
    user: session.user,
    session: {
      id: session.session.id,
      createdAt: session.session.createdAt,
      expiresAt: session.session.expiresAt,
    },
  });
});
