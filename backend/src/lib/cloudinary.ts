import { Readable } from "node:stream";
import { extname } from "node:path";
import { v2 as cloudinary } from "cloudinary";
import {
  env,
  getCloudinaryFolderRoot,
  isCloudinaryConfigured,
} from "../config/env.js";
import { ApiError } from "./http.js";

/** Cloudinary Free plan allows up to 10 MB per image. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** Branding logos are intentionally capped at 5 MB. */
export const MAX_BRANDING_LOGO_BYTES = 5 * 1024 * 1024;

/** Hero video banners are uploaded directly from the browser; keep videos under 30 MB. */
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024;

export const ALLOWED_VIDEO_MIME_TYPES = ["video/mp4", "video/webm"] as const;

export const CLOUDINARY_IMAGE_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".heic",
  ".heif",
] as const;

export const CLOUDINARY_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
] as const;

export type CloudinarySubfolder =
  | "banners"
  | "campus"
  | "events"
  | "programs"
  | "leadership"
  | "blog"
  | "partners"
  | "gallery"
  | "results"
  | "routines"
  | "branding";

export type ImageVariant = "banner" | "card" | "portrait" | "thumb";

/** Fixed resize widths per delivery context (kept small to save credits). */
export const IMAGE_VARIANT_WIDTHS: Record<ImageVariant, number> = {
  banner: 1600, // hero / banners
  card: 1000, // cards / spotlight / events / blog
  portrait: 800, // 4:5 leadership portraits
  thumb: 400, // admin thumbnails / partner logos
};

export interface ImageVariantUrls {
  banner: string;
  card: string;
  portrait: string;
  thumb: string;
}

export interface UploadedImageInput {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}

export interface StoredImage {
  url: string;
  publicId: string;
}

let cloudinaryConfigured = false;

function ensureCloudinaryConfigured(): void {
  if (!isCloudinaryConfigured()) {
    throw new ApiError(
      503,
      "CLOUDINARY_NOT_CONFIGURED",
      "Image uploads are unavailable because Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to backend/.env, then restart the server.",
    );
  }

  if (!cloudinaryConfigured) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME.trim(),
      api_key: env.CLOUDINARY_API_KEY.trim(),
      api_secret: env.CLOUDINARY_API_SECRET.trim(),
      secure: true,
    });
    cloudinaryConfigured = true;
  }
}

/* -------------------------------------------------------------------------- */
/*                       File signature validation (safe)                     */
/* -------------------------------------------------------------------------- */

type DetectedImageKind = "jpeg" | "png" | "webp" | "heic" | "heif";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs"]);
const HEIF_BRANDS = new Set(["mif1", "msf1", "heif"]);

function detectImageKind(buffer: Buffer): DetectedImageKind | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return "png";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  if (buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp") {
    // ISO-BMFF major brand -> HEIC / HEIF families (AVIF is not accepted).
    const brand = buffer.toString("ascii", 8, 12).toLowerCase();
    if (HEIC_BRANDS.has(brand)) return "heic";
    if (HEIF_BRANDS.has(brand)) return "heif";
  }
  return null;
}

const EXTENSION_TO_KIND: Record<string, DetectedImageKind[]> = {
  ".jpg": ["jpeg"],
  ".jpeg": ["jpeg"],
  ".png": ["png"],
  ".webp": ["webp"],
  ".heic": ["heic", "heif"],
  ".heif": ["heic", "heif"],
};

const MIME_TYPES_BY_EXTENSION: Record<string, Set<string>> = {
  ".jpg": new Set(["image/jpeg", "image/jpg", "application/octet-stream"]),
  ".jpeg": new Set(["image/jpeg", "image/jpg", "application/octet-stream"]),
  ".png": new Set(["image/png", "application/octet-stream"]),
  ".webp": new Set(["image/webp", "application/octet-stream"]),
  ".heic": new Set([
    "image/heic",
    "image/heif",
    "image/heic-sequence",
    "image/heif-sequence",
    "application/octet-stream",
  ]),
  ".heif": new Set([
    "image/heif",
    "image/heic",
    "image/heif-sequence",
    "image/heic-sequence",
    "application/octet-stream",
  ]),
};

/**
 * Validates size, declared MIME, extension and magic bytes before upload.
 * Extension, MIME and actual content must all agree.
 */
export function assertValidImageFile(file: UploadedImageInput): void {
  const ext = extname(file.originalname || "").toLowerCase();
  const allowedKinds = EXTENSION_TO_KIND[ext];
  if (!allowedKinds) {
    throw new ApiError(
      400,
      "UNSUPPORTED_IMAGE_TYPE",
      "Unsupported image type. Allowed formats: JPG, JPEG, PNG, WebP, HEIC, HEIF.",
    );
  }

  if (!file.buffer || file.buffer.length === 0) {
    throw new ApiError(400, "EMPTY_IMAGE", "The uploaded image file is empty.");
  }

  if (file.buffer.length > MAX_IMAGE_BYTES) {
    throw new ApiError(
      413,
      "IMAGE_TOO_LARGE",
      "Image is larger than the 10 MB upload limit.",
    );
  }

  const declaredMime = (file.mimetype || "").toLowerCase();
  const allowedMimes = MIME_TYPES_BY_EXTENSION[ext];
  if (!allowedMimes || !allowedMimes.has(declaredMime)) {
    throw new ApiError(
      400,
      "UNSUPPORTED_IMAGE_TYPE",
      `The file content type "${declaredMime || "unknown"}" does not match the allowed image types for ${ext}.`,
    );
  }

  const detected = detectImageKind(file.buffer);
  if (!detected || !allowedKinds.includes(detected)) {
    throw new ApiError(
      400,
      "INVALID_IMAGE_FILE",
      `The file "${file.originalname}" is not a valid ${ext.slice(1).toUpperCase()} image.`,
    );
  }
}

/* -------------------------------------------------------------------------- */
/*                              Upload / delete                               */
/* -------------------------------------------------------------------------- */

const BRANDING_LOGO_KINDS_BY_EXTENSION: Record<string, DetectedImageKind> = {
  ".jpg": "jpeg",
  ".jpeg": "jpeg",
  ".png": "png",
  ".webp": "webp",
};
const BRANDING_LOGO_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

/** Strict Navbar/Footer logo validation: PNG, JPEG, WebP only, max 5 MB. Rejects SVG. */
export function assertValidBrandingLogoFile(file: UploadedImageInput): void {
  const ext = extname(file.originalname || "").toLowerCase();
  const expectedKind = BRANDING_LOGO_KINDS_BY_EXTENSION[ext];
  if (!expectedKind) {
    throw new ApiError(
      400,
      "UNSUPPORTED_LOGO_TYPE",
      "Unsupported logo format. Use PNG, JPG, JPEG, or WebP.",
    );
  }
  if (!file.buffer || file.buffer.length === 0) {
    throw new ApiError(400, "EMPTY_IMAGE", "The uploaded logo file is empty.");
  }
  if (file.buffer.length > MAX_BRANDING_LOGO_BYTES) {
    throw new ApiError(
      413,
      "BRANDING_LOGO_TOO_LARGE",
      "Logo must be 5 MB or smaller.",
    );
  }
  const declaredMime = (file.mimetype || "").toLowerCase();
  if (!BRANDING_LOGO_MIME_TYPES.has(declaredMime)) {
    throw new ApiError(
      400,
      "UNSUPPORTED_LOGO_TYPE",
      "Unsupported logo content type. Use PNG, JPEG, or WebP.",
    );
  }
  const detected = detectImageKind(file.buffer);
  if (!detected || detected !== expectedKind) {
    throw new ApiError(
      400,
      "INVALID_IMAGE_FILE",
      `The file "${file.originalname}" is not a valid ${expectedKind.toUpperCase()} logo image.`,
    );
  }
}

function uploadBufferToCloudinary(
  buffer: Buffer,
  subfolder: CloudinarySubfolder,
): Promise<StoredImage> {
  ensureCloudinaryConfigured();

  const root = getCloudinaryFolderRoot();
  const folder = `${root}/${subfolder}`;

  return new Promise<StoredImage>((resolve, reject) => {
    // No incoming transformation here: f_auto / q_auto are delivery-time only.
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        use_filename: false,
        unique_filename: true,
        overwrite: false,
      },
      (error, result) => {
        if (error || !result?.secure_url || !result.public_id) {
          reject(
            new ApiError(
              502,
              "CLOUDINARY_UPLOAD_FAILED",
              "Cloudinary could not store the image. Please try again.",
            ),
          );
          return;
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );

    // Stream the multer memory buffer with Node's built-in Readable.
    Readable.from(buffer).pipe(uploadStream);
  });
}

/** Validates and uploads a multer memory buffer into CLOUDINARY_FOLDER/<subfolder>. */
export async function uploadImage(
  file: UploadedImageInput,
  subfolder: CloudinarySubfolder,
): Promise<StoredImage> {
  ensureCloudinaryConfigured();
  assertValidImageFile(file);
  return uploadBufferToCloudinary(file.buffer, subfolder);
}

/** Uploads a validated PNG/JPEG/WebP logo into CLOUDINARY_FOLDER/branding. */
export async function uploadBrandingLogo(
  file: UploadedImageInput,
): Promise<StoredImage> {
  ensureCloudinaryConfigured();
  assertValidBrandingLogoFile(file);
  return uploadBufferToCloudinary(file.buffer, "branding");
}

export interface DirectUploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  resourceType: "image" | "video";
}

/**
 * Creates short-lived signed parameters for direct browser-to-Cloudinary
 * uploads. The API secret is only used to compute the signature and is never
 * returned to the client.
 */
export function createDirectUploadSignature(
  folder: string,
  resourceType: "image" | "video",
): DirectUploadSignature {
  ensureCloudinaryConfigured();
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { folder, timestamp },
    env.CLOUDINARY_API_SECRET.trim(),
  );
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME.trim(),
    apiKey: env.CLOUDINARY_API_KEY.trim(),
    timestamp,
    signature,
    folder,
    resourceType,
  };
}

/**
 * Deletes an asset from Cloudinary. Never throws: returns true when the asset
 * was removed or already absent, false when cleanup should be retried later.
 */
export async function deleteCloudinaryAsset(
  publicId: string,
  resourceType: "image" | "video" = "image",
): Promise<boolean> {
  if (!publicId || !isCloudinaryConfigured()) return false;

  try {
    ensureCloudinaryConfigured();
    const result: unknown = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      invalidate: true,
    });
    const outcome =
      typeof result === "object" && result !== null && "result" in result
        ? String((result as { result?: unknown }).result ?? "")
        : "";
    return outcome === "ok" || outcome === "not found";
  } catch (error) {
    console.warn(
      `[cloudinary] Could not delete asset ${publicId}: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/*                          Delivery URL optimization                         */
/* -------------------------------------------------------------------------- */

/**
 * Inserts delivery-time transformations as slash-separated path components:
 *   /image/upload/f_auto/q_auto/c_limit,w_1000/v123/.../file.jpg
 * Never used as an incoming (upload) transformation.
 */
export function buildDeliveryUrl(
  secureUrl: string,
  variant: ImageVariant = "card",
): string {
  if (!secureUrl) return secureUrl;

  try {
    const url = new URL(secureUrl);
    if (url.hostname !== "res.cloudinary.com") return secureUrl;

    const marker = "/image/upload/";
    const index = url.pathname.indexOf(marker);
    if (index === -1) return secureUrl;

    const prefix = url.pathname.slice(0, index + marker.length);
    const rest = url.pathname.slice(index + marker.length);
    if (/^f_auto\//.test(rest)) return secureUrl;

    const width = IMAGE_VARIANT_WIDTHS[variant];
    url.pathname = `${prefix}f_auto/q_auto/c_limit,w_${width}/${rest}`;
    return url.toString();
  } catch {
    return secureUrl;
  }
}

/** Fixed delivery variants: banner 1600w, card 1000w, portrait 800w, thumb 400w. */
export function buildDeliveryVariants(secureUrl: string): ImageVariantUrls {
  return {
    banner: buildDeliveryUrl(secureUrl, "banner"),
    card: buildDeliveryUrl(secureUrl, "card"),
    portrait: buildDeliveryUrl(secureUrl, "portrait"),
    thumb: buildDeliveryUrl(secureUrl, "thumb"),
  };
}

/**
 * True only for an HTTPS Cloudinary URL from the configured cloud account.
 * Used before accepting a browser-registered asset URL.
 */
export function isOwnCloudinaryUrl(value: string): boolean {
  const cloudName = env.CLOUDINARY_CLOUD_NAME.trim();
  if (!cloudName) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      url.pathname.startsWith(`/${cloudName}/`)
    );
  } catch {
    return false;
  }
}

/** True only for a Cloudinary video delivery URL from the configured account. */
export function isOwnCloudinaryVideoUrl(value: string): boolean {
  if (!isOwnCloudinaryUrl(value)) return false;
  try {
    const url = new URL(value);
    const cloudName = env.CLOUDINARY_CLOUD_NAME.trim();
    return url.pathname.startsWith(`/${cloudName}/video/upload/`);
  } catch {
    return false;
  }
}

/**
 * Derives a first-frame JPG poster URL from a Cloudinary video URL using
 * `f_jpg,so_0`, replacing any existing extension cleanly. Cloudinary can serve
 * the original video bytes unless `f_jpg` is explicit, which breaks <img>
 * poster fallbacks.
 */
export function deriveCloudinaryVideoPosterUrl(videoUrl: string): string {
  if (!isOwnCloudinaryVideoUrl(videoUrl)) return "";
  const cloudName = env.CLOUDINARY_CLOUD_NAME.trim();
  const marker = `/${cloudName}/video/upload/`;
  try {
    const url = new URL(videoUrl);
    if (!url.pathname.startsWith(marker)) return "";
    const rest = url.pathname
      .slice(marker.length)
      .replace(/^\/+/, "")
      .replace(/\.[a-z0-9]+$/i, "");
    if (!rest) return "";
    url.pathname = `${marker}f_jpg,so_0/${rest}.jpg`;
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return "";
  }
}

/**
 * High-resolution delivery URL for official routine photos so small timetable
 * text stays readable: f_auto/q_auto/c_limit,w_2000. Delivery-time only.
 */
export function buildRoutineDeliveryUrl(secureUrl: string): string {
  if (!secureUrl) return secureUrl;

  try {
    const url = new URL(secureUrl);
    if (url.hostname !== "res.cloudinary.com") return secureUrl;

    const marker = "/image/upload/";
    const index = url.pathname.indexOf(marker);
    if (index === -1) return secureUrl;

    const prefix = url.pathname.slice(0, index + marker.length);
    const rest = url.pathname.slice(index + marker.length);
    if (/^f_auto\//.test(rest)) return secureUrl;

    url.pathname = `${prefix}f_auto/q_auto/c_limit,w_2000/${rest}`;
    return url.toString();
  } catch {
    return secureUrl;
  }
}
