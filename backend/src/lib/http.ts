import type { ZodType } from "zod";

/** Error type understood by the central Express error handler. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function parseOrThrow<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;

  const issues = result.error.issues.map((issue) => ({
    path: issue.path.join(".") || "body",
    message: issue.message,
  }));
  const first = issues[0];
  throw new ApiError(
    400,
    "VALIDATION_ERROR",
    first ? `${first.path}: ${first.message}` : "Invalid request data.",
    issues,
  );
}

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

export function isValidObjectId(value: string): boolean {
  return OBJECT_ID_PATTERN.test(value);
}

export function assertValidObjectId(value: string, label = "id"): string {
  if (!isValidObjectId(value)) {
    throw new ApiError(400, "INVALID_ID", `Invalid ${label}.`);
  }
  return value;
}

/** Clamped page/limit pagination for admin list endpoints (max limit 50). */
export function parsePagination(
  query: Record<string, unknown>,
  defaultLimit = 20,
): { page: number; limit: number; skip: number } {
  const rawPage = typeof query.page === "string" ? Number.parseInt(query.page, 10) : 1;
  const rawLimit =
    typeof query.limit === "string" ? Number.parseInt(query.limit, 10) : defaultLimit;
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit)
    ? Math.min(50, Math.max(1, rawLimit))
    : defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
