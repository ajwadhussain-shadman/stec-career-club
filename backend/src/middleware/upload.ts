import { extname } from "node:path";
import multer from "multer";
import { ApiError } from "../lib/http.js";
import { MAX_IMAGE_BYTES } from "../lib/cloudinary.js";

export const MAX_FILES_PER_UPLOAD = 12;

const ALLOWED_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".heic",
  ".heif",
]);

const ALLOWED_DECLARED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
  "application/octet-stream",
]);

/**
 * Multer memory storage keeps the file in memory only long enough to stream it
 * to Cloudinary. The 10 MB per-file limit matches Cloudinary's Free plan.
 * Magic-byte validation happens in cloudinary.ts before the upload begins.
 */
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: MAX_FILES_PER_UPLOAD,
    fields: 20,
  },
  fileFilter(_req, file, callback) {
    const extension = extname(file.originalname || "").toLowerCase();
    const mime = (file.mimetype || "").toLowerCase();

    if (!ALLOWED_EXTENSIONS.has(extension)) {
      callback(
        new ApiError(
          400,
          "UNSUPPORTED_IMAGE_TYPE",
          `Unsupported file "${file.originalname}". Allowed formats: JPG, JPEG, PNG, WebP, HEIC, HEIF.`,
        ),
      );
      return;
    }

    if (mime && !ALLOWED_DECLARED_MIME_TYPES.has(mime)) {
      callback(
        new ApiError(
          400,
          "UNSUPPORTED_IMAGE_TYPE",
          `Unsupported content type "${mime}". Allowed formats: JPG, JPEG, PNG, WebP, HEIC, HEIF.`,
        ),
      );
      return;
    }

    callback(null, true);
  },
});
