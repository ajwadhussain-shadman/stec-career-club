import type { AccountUser } from "@/types/api";

const AUTH_ROUTE_PATHS = new Set([
 "/login",
 "/forgot-password",
 "/reset-password",
]);

/**
 * Only allow same-site absolute paths as post-login destinations.
 * Rejects protocol-relative URLs, external origins, backslashes and newlines.
 */
export function sanitizeNextPath(value: string | null | undefined): string | null {
 const raw = (value ?? "").trim();
 if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
 if (raw.includes("\\") || /[\r\n]/.test(raw)) return null;
 const pathname = raw.split(/[?#]/, 1)[0] ?? "";
 if (!pathname || AUTH_ROUTE_PATHS.has(pathname)) return null;
 return raw;
}

function hasCompletedOnboarding(user: AccountUser | null | undefined): boolean {
 return Boolean(
  user?.cohortId?.trim() &&
   user?.department?.trim() &&
   user?.batchLabel?.trim() &&
   user?.studentId?.trim(),
 );
}

/**
 * Decide where a freshly signed-in user should land:
 * - ADMIN -> /admin
 * - approved CR -> /cr
 * - approved student -> /portal
 * - pending/un-onboarded -> /join (or /portal status card once onboarding is done)
 * A safe internal ?next= destination takes priority.
 */
export function postAuthDestination(
 user: AccountUser | null | undefined,
 nextPath?: string | null,
): string {
 const safeNext = sanitizeNextPath(nextPath);
 if (safeNext) return safeNext;

 const approved = user?.status === "APPROVED";
 const role = user?.role ?? "STUDENT";
 if (approved && role === "ADMIN") return "/admin";
 if (approved && role === "CR") return "/cr";
 if (approved) return "/portal";
 if (hasCompletedOnboarding(user)) return "/portal";
 return "/join";
}
