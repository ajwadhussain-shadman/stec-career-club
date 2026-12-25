import type { Request, Response, NextFunction } from "express";
import { isDatabaseConnected } from "../lib/mongo.js";

/** Returns a clear 503 JSON error instead of buffering queries when MongoDB is down. */
export function requireDatabase(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!isDatabaseConnected()) {
    res.status(503).json({
      error: "DATABASE_NOT_CONNECTED",
      message:
        "The database is not connected. Check MONGODB_URI in backend/.env and restart the server.",
    });
    return;
  }

  next();
}
