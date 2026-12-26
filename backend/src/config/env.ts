import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const currentDir = dirname(fileURLToPath(import.meta.url));

// Resolves to backend/.env from both src/config (tsx) and dist/config (node).
// Existing process.env values (e.g. from a hosting platform) take precedence.
dotenv.config({ path: resolve(currentDir, "../../.env"), quiet: true });

const trimmed = (value: unknown): unknown =>
  typeof value === "string" ? value.trim() : value;

const blankToUndefined = (value: unknown): unknown => {
  const text = trimmed(value);
  return text === "" || text === undefined || text === null ? undefined : text;
};

const envSchema = z.object({
  NODE_ENV: z.preprocess(
    blankToUndefined,
    z.enum(["development", "test", "production"]).default("development"),
  ),
  PORT: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(1).max(65535).default(5000),
  ),
  TZ: z.preprocess(blankToUndefined, z.string().default("Asia/Dhaka")),

  MONGODB_URI: z.preprocess(blankToUndefined, z.string().default("")),
  MONGODB_DB_NAME: z.preprocess(blankToUndefined, z.string().default("ccs_stec")),

  BETTER_AUTH_SECRET: z.preprocess(blankToUndefined, z.string().default("")),
  BETTER_AUTH_URL: z.preprocess(
    blankToUndefined,
    z.url().default("http://localhost:5000"),
  ),
  FRONTEND_URL: z.preprocess(
    blankToUndefined,
    z.url().default("http://localhost:3000"),
  ),
  TRUSTED_ORIGINS: z.preprocess(blankToUndefined, z.string().default("")),

  GOOGLE_CLIENT_ID: z.preprocess(blankToUndefined, z.string().default("")),
  GOOGLE_CLIENT_SECRET: z.preprocess(blankToUndefined, z.string().default("")),

  // Optional email delivery for password resets. All fields are optional so
  // local development and builds work without a mail provider configured.
  RESEND_API_KEY: z.preprocess(blankToUndefined, z.string().default("")),
  MAIL_FROM: z.preprocess(blankToUndefined, z.string().default("")),
  SMTP_HOST: z.preprocess(blankToUndefined, z.string().default("")),
  SMTP_PORT: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(1).max(65535).default(465),
  ),
  SMTP_SECURE: z.preprocess((value) => {
    const text = trimmed(value);
    if (text === "" || text === undefined || text === null) return undefined;
    if (typeof value === "boolean") return value;
    const normalized = String(text).toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
    if (["false", "0", "no", "off"].includes(normalized)) return false;
    return value;
  }, z.boolean().optional()),
  SMTP_USER: z.preprocess(blankToUndefined, z.string().default("")),
  SMTP_PASS: z.preprocess(blankToUndefined, z.string().default("")),

  SEED_ADMIN_EMAIL: z.preprocess(blankToUndefined, z.string().default("")),

  CLOUDINARY_CLOUD_NAME: z.preprocess(blankToUndefined, z.string().default("")),
  CLOUDINARY_API_KEY: z.preprocess(blankToUndefined, z.string().default("")),
  CLOUDINARY_API_SECRET: z.preprocess(blankToUndefined, z.string().default("")),
  CLOUDINARY_FOLDER: z.preprocess(blankToUndefined, z.string().default("ccs-stec")),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
  throw new Error(
    `Invalid backend environment configuration. Check backend/.env:\n${details}`,
  );
}

export const env = parsedEnv.data;

// Apply the configured timezone to this Node process.
process.env.TZ = env.TZ;

/* -------------------------------------------------------------------------- */
/*                          Setup / readiness helpers                         */
/* -------------------------------------------------------------------------- */

// Matches values that are obviously still template text.
const PLACEHOLDER_PATTERN = /(change[-_ ]?me|placeholder|your[-_ ]|<[^>]*>)/i;

const MONGODB_URI_PATTERN = /^mongodb(\+srv)?:\/\/[^\s]+$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function looksLikePlaceholder(value: string): boolean {
  const text = value.trim();
  return text === "" || PLACEHOLDER_PATTERN.test(text);
}

/**
 * True in production builds/runtimes. Vercel can carry a copied
 * NODE_ENV=development env var, so a production deployment is also detected
 * through Vercel's own VERCEL_ENV=production flag. This keeps reset-link logs
 * off, rate limiting on, and auth-secret enforcement active in production.
 */
export function isProductionRuntime(): boolean {
  return (
    env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production"
  );
}

export function isMongoUriUsable(uri: string = env.MONGODB_URI): boolean {
  return !looksLikePlaceholder(uri) && MONGODB_URI_PATTERN.test(uri.trim());
}

export function isAuthSecretUsable(secret: string = env.BETTER_AUTH_SECRET): boolean {
  const text = secret.trim();
  return text.length >= 32 && !looksLikePlaceholder(text);
}

export function isGoogleOAuthConfigured(): boolean {
  return (
    !looksLikePlaceholder(env.GOOGLE_CLIENT_ID) &&
    !looksLikePlaceholder(env.GOOGLE_CLIENT_SECRET)
  );
}

/** True only when all three Cloudinary server-side credentials are present. */
export function isCloudinaryConfigured(): boolean {
  return (
    !looksLikePlaceholder(env.CLOUDINARY_CLOUD_NAME) &&
    !looksLikePlaceholder(env.CLOUDINARY_API_KEY) &&
    !looksLikePlaceholder(env.CLOUDINARY_API_SECRET)
  );
}

/** Resend HTTP API is selected first when its API key is configured. */
export function isResendConfigured(): boolean {
  return !looksLikePlaceholder(env.RESEND_API_KEY);
}

/** SMTP fallback is selected when host, user and password are all present. */
export function isSmtpConfigured(): boolean {
  return (
    !looksLikePlaceholder(env.SMTP_HOST) &&
    !looksLikePlaceholder(env.SMTP_USER) &&
    !looksLikePlaceholder(env.SMTP_PASS)
  );
}

export function isEmailDeliveryConfigured(): boolean {
  return isResendConfigured() || isSmtpConfigured();
}

/** Sender used for password reset emails. Defaults safely for Gmail SMTP. */
export function getMailFrom(): string {
  const configured = env.MAIL_FROM.trim();
  if (configured) return configured;
  if (isSmtpConfigured()) return env.SMTP_USER.trim();
  return "Career Club STEC <onboarding@resend.dev>";
}

/** Default secure=true on port 465, secure=false on port 587. */
export function isSmtpSecure(): boolean {
  return env.SMTP_SECURE ?? env.SMTP_PORT === 465;
}

/** Root folder for CMS uploads; subfolders (banners, campus, ...) sit under it. */
export function getCloudinaryFolderRoot(): string {
  const cleaned = env.CLOUDINARY_FOLDER.trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/");
  return cleaned || "ccs-stec";
}

/** The one verified email that is allowed to be auto-promoted to ADMIN. */
export function getSeedAdminEmail(): string | null {
  const email = env.SEED_ADMIN_EMAIL.trim().toLowerCase();
  if (looksLikePlaceholder(email) || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

function toOrigins(value: string): string[] {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      try {
        return new URL(entry).origin;
      } catch {
        // Allow wildcard patterns (e.g. https://*.example.com) to pass through.
        return entry.replace(/\/+$/, "");
      }
    });
}

/**
 * Browser origins allowed to call the API with credentials and to be used as
 * Better Auth redirect targets: FRONTEND_URL plus any extra TRUSTED_ORIGINS.
 */
export const trustedOrigins: string[] = Array.from(
  new Set([...toOrigins(env.FRONTEND_URL), ...toOrigins(env.TRUSTED_ORIGINS)]),
);

export interface SetupIssue {
  key: string;
  message: string;
  optional?: boolean;
}

/** Human-readable list of env values that are missing or still placeholders. */
export function getSetupIssues(): SetupIssue[] {
  const issues: SetupIssue[] = [];

  if (!isMongoUriUsable()) {
    issues.push({
      key: "MONGODB_URI",
      message:
        "add your MongoDB connection string (an Atlas replica set / sharded cluster URI so transactions work)",
    });
  }

  if (!isAuthSecretUsable()) {
    issues.push({
      key: "BETTER_AUTH_SECRET",
      message:
        "set 32+ high-entropy characters, e.g. generate one with `openssl rand -base64 32`",
    });
  }

  if (looksLikePlaceholder(env.GOOGLE_CLIENT_ID)) {
    issues.push({
      key: "GOOGLE_CLIENT_ID",
      message: "add the Google OAuth 2.0 Web client ID",
    });
  }

  if (looksLikePlaceholder(env.GOOGLE_CLIENT_SECRET)) {
    issues.push({
      key: "GOOGLE_CLIENT_SECRET",
      message: "add the Google OAuth 2.0 Web client secret",
    });
  }

  if (!getSeedAdminEmail()) {
    if (env.SEED_ADMIN_EMAIL.trim() !== "") {
      issues.push({
        key: "SEED_ADMIN_EMAIL",
        message:
          "is not a valid email address, so bootstrap admin promotion is disabled",
        optional: true,
      });
    } else {
      issues.push({
        key: "SEED_ADMIN_EMAIL",
        message:
          "add the first admin's verified Google email to auto-promote them on sign-in",
        optional: true,
      });
    }
  }

  if (!isCloudinaryConfigured()) {
    const missingCloudinary = [
      ["CLOUDINARY_CLOUD_NAME", env.CLOUDINARY_CLOUD_NAME],
      ["CLOUDINARY_API_KEY", env.CLOUDINARY_API_KEY],
      ["CLOUDINARY_API_SECRET", env.CLOUDINARY_API_SECRET],
    ] as const;

    for (const [key, value] of missingCloudinary) {
      if (!looksLikePlaceholder(value)) continue;
      issues.push({
        key,
        message:
          "optional until CMS media uploads: add your Cloudinary credentials (server-side only)",
        optional: true,
      });
    }
  }

  if (isProductionRuntime()) {
    const isLocal = (url: string) =>
      /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(url);
    if (isLocal(env.BETTER_AUTH_URL)) {
      issues.push({
        key: "BETTER_AUTH_URL",
        message: "must be the public HTTPS URL of this API in production",
      });
    }
    if (isLocal(env.FRONTEND_URL)) {
      issues.push({
        key: "FRONTEND_URL",
        message: "must be the public HTTPS URL of the frontend in production",
      });
    }
  }

  return issues;
}
