import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import multer from "multer";
import { toNodeHandler } from "better-auth/node";
import { trustedOrigins } from "./config/env.js";
import { auth, isAuthConfigured } from "./lib/auth.js";
import { ApiError } from "./lib/http.js";
import { connectDatabase, isDatabaseConnected } from "./lib/mongo.js";
import { healthRouter } from "./routes/health.routes.js";
import { meRouter } from "./routes/me.routes.js";
import { notificationsRouter } from "./routes/notifications.routes.js";
import { publicRouter } from "./routes/public.routes.js";
import { portalRouter } from "./routes/portal.routes.js";
import { crRouter } from "./routes/cr.routes.js";
import { adminAnnouncementsRouter, adminBlogRouter, adminLeadershipRouter, adminPartnersRouter } from "./routes/adminContent.routes.js";
import { adminBrandingRouter } from "./routes/adminBranding.routes.js";
import { adminContactRouter } from "./routes/adminContact.routes.js";
import { adminCohortsRouter } from "./routes/adminCohorts.routes.js";
import { adminEventsRouter } from "./routes/adminEvents.routes.js";
import { adminMediaRouter } from "./routes/adminMedia.routes.js";
import { adminMembershipsRouter } from "./routes/adminMemberships.routes.js";
import { adminDonationsRouter } from "./routes/adminDonations.routes.js";
import { adminOverviewRouter } from "./routes/adminOverview.routes.js";
import { adminResourcesRouter } from "./routes/adminResources.routes.js";
import { adminRoutinesRouter } from "./routes/adminRoutines.routes.js";
import { adminTopResultsRouter } from "./routes/adminTopResults.routes.js";
import { adminUsersRouter } from "./routes/adminUsers.routes.js";

function buildApp() {
  const app = express();
  app.disable("x-powered-by");

  // Raised body limits for CMS JSON (long event descriptions) while staying
  // far below multipart upload limits handled by multer.
  const jsonParser = express.json({ limit: "1mb" });

  // CORS first so preflight (OPTIONS) requests, including those to
  // /api/auth/*, receive the right headers. Credentials are required because
  // the frontend (localhost:3000) sends the session cookie to the API
  // (localhost:5000) cross-origin.
  app.use(
    cors({
      origin: trustedOrigins,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );

  // On serverless platforms (e.g. Vercel) a fresh instance can receive requests
  // without running index.ts's startup path. Await the cached MongoDB
  // connection promise before any handler (including Better Auth) touches the
  // database. Failures fall through so requireDatabase can return a clear 503.
  app.use(async (_req, _res, next) => {
    if (!isDatabaseConnected()) {
      try {
        await connectDatabase();
      } catch {
        // Route-level requireDatabase guards return a clear 503 response.
      }
    }
    next();
  });

  // Installed Express is v5, which uses path-to-regexp v8 wildcard syntax
  // (`*splat`). For Express v4 this route would be "/api/auth/*".
  //
  // The Better Auth handler MUST be mounted before express.json(): a body
  // parser would consume the raw request stream before Better Auth can read it.
  if (isAuthConfigured()) {
    app.all("/api/auth/*splat", toNodeHandler(auth));
  } else {
    // Scaffold mode: no database URI yet, so Better Auth is not constructed.
    app.all("/api/auth/*splat", (_req, res) => {
      res.status(503).json({
        error: "AUTH_NOT_CONFIGURED",
        message:
          "Auth is not configured yet. Fill in MONGODB_URI (and the Better Auth / Google values) in backend/.env, then restart the server.",
      });
    });
  }

  // Body parsing for the application's own JSON routes only. Multipart upload
  // routes are parsed by multer inside the admin routers.
  app.use(jsonParser);

  app.get("/", (_req, res) => {
    res.json({
      service: "ccs-backend",
      health: "/api/health",
      auth: "/api/auth/ok",
      me: "/api/me",
      publicCms: "/api/public/home",
      adminCms: "/api/admin/site-content",
    });
  });

  app.use("/api/health", healthRouter);
  app.use("/api/me", meRouter);
  app.use("/api/notifications", notificationsRouter);

  // Public, read-only CMS endpoints (active/published records only).
  app.use("/api/public", publicRouter);

  // Approved student portal API (STUDENT, CR, ADMIN; cohort derived server-side).
  app.use("/api/portal", portalRouter);

  // CR Panel API (CR or ADMIN only; batch derived server-side for CRs).
  app.use("/api/cr", crRouter);

  // Admin CMS + operations endpoints. Every router applies requireAdmin
  // (Better Auth session + role ADMIN + status APPROVED) and requireDatabase.
  app.use("/api/admin", adminOverviewRouter);
  app.use("/api/admin/cohorts", adminCohortsRouter);
  app.use("/api/admin/users", adminUsersRouter);
  // Legacy membership applications remain read/reviewable for history only.
  app.use("/api/admin/memberships", adminMembershipsRouter);
  app.use("/api/admin/donations", adminDonationsRouter);
  app.use("/api/admin/contact-messages", adminContactRouter);
  app.use("/api/admin/leadership", adminLeadershipRouter);
  app.use("/api/admin/blog", adminBlogRouter);
  app.use("/api/admin/announcements", adminAnnouncementsRouter);
  app.use("/api/admin/partners", adminPartnersRouter);
  app.use("/api/admin/branding", adminBrandingRouter);
  app.use("/api/admin/media", adminMediaRouter);
  app.use("/api/admin/events", adminEventsRouter);
  app.use("/api/admin/routines", adminRoutinesRouter);
  app.use("/api/admin/resources", adminResourcesRouter);
  app.use("/api/admin/top-results", adminTopResultsRouter);

  // 404 for unknown API routes.
  app.use((req, res) => {
    res.status(404).json({
      error: "NOT_FOUND",
      message: `No route for ${req.method} ${req.originalUrl}`,
    });
  });

  // Central error handler (Express 5 forwards rejected async handlers here).
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;

    if (err instanceof ApiError) {
      res.status(err.status).json({
        error: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      });
      return;
    }

    if (err instanceof multer.MulterError) {
      const responses: Record<
        string,
        { status: number; error: string; message: string }
      > = {
        LIMIT_FILE_SIZE: {
          status: 413,
          error: "IMAGE_TOO_LARGE",
          message: "Each image must be 10 MB or smaller.",
        },
        LIMIT_FILE_COUNT: {
          status: 400,
          error: "TOO_MANY_FILES",
          message: "Upload at most 12 images at a time.",
        },
        LIMIT_UNEXPECTED_FILE: {
          status: 400,
          error: "UNEXPECTED_FILE",
          message:
            'Unexpected file field. Use "image" for a single image or "images" for multiple images.',
        },
      };
      const info = responses[err.code] ?? {
        status: 400,
        error: "UPLOAD_ERROR",
        message: "The image upload could not be processed.",
      };
      res.status(info.status).json({ error: info.error, message: info.message });
      return;
    }

    const candidate = err as {
      name?: string;
      code?: number;
      message?: string;
    };

    if (candidate.name === "ValidationError" || candidate.name === "CastError") {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: candidate.message ?? "Invalid data.",
      });
      return;
    }

    if (candidate.code === 11000) {
      res.status(409).json({
        error: "CONFLICT",
        message: "A record with that unique value already exists.",
      });
      return;
    }

    // Never log request bodies, headers or secrets; keep only a short message.
    console.error(
      "[server] Unhandled error:",
      err instanceof Error ? `${err.name}: ${err.message}` : err,
    );

    res.status(500).json({
      error: "INTERNAL_SERVER_ERROR",
      message: "Unexpected server error.",
    });
  });

  return app;
}

const app = buildApp();

export default app;
