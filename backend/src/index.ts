import type { Server } from "node:http";
import { createApp } from "./app.js";
import { env, getSetupIssues } from "./config/env.js";
import { connectDatabase, disconnectDatabase } from "./lib/mongo.js";

function logSetupStatus(): void {
  const issues = getSetupIssues();

  if (issues.length === 0) {
    console.log("[config] Environment looks complete.");
    return;
  }

  console.warn("\n[config] Some backend/.env values still need your attention:");
  for (const issue of issues) {
    const tag = issue.optional ? "optional" : "required";
    console.warn(`  - ${issue.key} (${tag}): ${issue.message}`);
  }
  console.warn(
    "  Fill these in and restart the server to enable Google Sign-In. See backend/.env.example.\n",
  );
}

async function start(): Promise<void> {
  logSetupStatus();

  try {
    const connected = await connectDatabase();
    if (connected) {
      console.log(
        `[db] Connected to MongoDB (database: ${env.MONGODB_DB_NAME}).`,
      );
      try {
        const { backfillApprovedMembers } = await import("./lib/membership.js");
        const updated = await backfillApprovedMembers();
        if (updated > 0) {
          console.log(
            `[db] Marked ${updated} approved account${updated === 1 ? "" : "s"} as club members automatically.`,
          );
        }
      } catch (error) {
        console.warn(
          "[db] Could not backfill approved club members:",
          error instanceof Error ? error.message : error,
        );
      }
    } else {
      console.warn(
        "[db] Skipped the MongoDB connection because MONGODB_URI is empty or still a placeholder.",
      );
      console.warn(
        "[db] Starting anyway: /api/health works, but sign-in and /api/me need a database.",
      );
    }
  } catch (error) {
    console.error(
      "[db] MongoDB connection failed:",
      error instanceof Error ? error.message : error,
    );
    console.warn(
      "[db] Continuing without a database. Check MONGODB_URI, your Atlas IP access list, and the database user's password.",
    );
  }

  const app = createApp();
  const server: Server = app.listen(env.PORT, () => {
    console.log(
      `[server] CCS API listening on http://localhost:${env.PORT} (${env.NODE_ENV}, TZ=${env.TZ})`,
    );
    console.log(
      `[server] health=http://localhost:${env.PORT}/api/health  auth=http://localhost:${env.PORT}/api/auth/ok  me=http://localhost:${env.PORT}/api/me`,
    );
  });

  server.on("error", (error) => {
    console.error("[server] HTTP server error:", error);
    process.exitCode = 1;
  });

  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log(`\n[server] ${signal} received, shutting down...`);
    server.close(() => {
      void disconnectDatabase()
        .catch(() => undefined)
        .finally(() => process.exit(0));
    });

    // Do not hang forever on idle keep-alive sockets.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch((error: unknown) => {
  console.error("[server] Fatal startup error:", error);
  process.exit(1);
});
