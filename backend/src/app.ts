import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { toNodeHandler } from "better-auth/node";
import { trustedOrigins } from "./config/env.js";
import { auth, isAuthConfigured } from "./lib/auth.js";
import { healthRouter } from "./routes/health.routes.js";
import { meRouter } from "./routes/me.routes.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");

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

  // Installed Express is v5, which uses path-to-regexp v8 wildcard syntax
  // (`*splat`). For Express v4 this route would be "/api/auth/*".
  //
  // The Better Auth handler MUST be mounted before express.json(): a body
  // parser would consume the raw request stream before Better Auth can read it.
  if (isAuthConfigured()) {
    app.all("/api/auth/*splat", toNodeHandler(auth));
  } else {
    // Scaffold mode: no database URI yet, so Better Auth is not constructed.
    // This keeps startup clean while .env is still a template.
    app.all("/api/auth/*splat", (_req, res) => {
      res.status(503).json({
        error: "AUTH_NOT_CONFIGURED",
        message:
          "Auth is not configured yet. Fill in MONGODB_URI (and the Better Auth / Google values) in backend/.env, then restart the server.",
      });
    });
  }

  // Body parsing for the application's own routes only.
  app.use(express.json({ limit: "1mb" }));

  app.get("/", (_req, res) => {
    res.json({
      service: "ccs-backend",
      health: "/api/health",
      auth: "/api/auth/ok",
      me: "/api/me",
    });
  });

  app.use("/api/health", healthRouter);
  app.use("/api/me", meRouter);

  // 404 for unknown API routes.
  app.use((req, res) => {
    res.status(404).json({
      error: "NOT_FOUND",
      message: `No route for ${req.method} ${req.originalUrl}`,
    });
  });

  // Central error handler (Express 5 forwards rejected async handlers here).
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error("[server] Unhandled error:", err);

    if (res.headersSent) return;

    res.status(500).json({
      error: "INTERNAL_SERVER_ERROR",
      message:
        "Unexpected server error. If this is an auth request, check that MongoDB is configured and reachable.",
    });
  });

  return app;
}
