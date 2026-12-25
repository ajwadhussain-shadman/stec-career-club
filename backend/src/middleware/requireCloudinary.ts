import type { Request, Response, NextFunction } from "express";
import { isCloudinaryConfigured } from "../config/env.js";

/**
 * Fails upload endpoints gracefully with 503 before multer reads the request
 * when Cloudinary credentials are blank. Server startup is never affected.
 */
export function requireCloudinary(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!isCloudinaryConfigured()) {
    res.status(503).json({
      error: "CLOUDINARY_NOT_CONFIGURED",
      message:
        "Image uploads are unavailable because Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to backend/.env, then restart the server.",
    });
    return;
  }

  next();
}
