import type { Request, Response } from "express";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5_000;

function clientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || "unknown";
}

/**
 * Lightweight in-memory fixed-window limiter for public write endpoints.
 * Returns false after sending a clean 429 response, so callers can `return`.
 */
export function enforceRateLimit(
  req: Request,
  res: Response,
  options: { scope: string; limit: number; windowMs: number },
): boolean {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }

  const key = `${options.scope}:${clientKey(req)}`;
  const existing = buckets.get(key);
  const bucket =
    !existing || existing.resetAt <= now
      ? { count: 0, resetAt: now + options.windowMs }
      : existing;

  bucket.count += 1;
  buckets.set(key, bucket);

  if (bucket.count <= options.limit) return true;

  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  res.setHeader("Retry-After", String(retryAfterSeconds));
  res.status(429).json({
    error: "RATE_LIMITED",
    message: "Too many requests. Please wait a few minutes and try again.",
  });
  return false;
}
