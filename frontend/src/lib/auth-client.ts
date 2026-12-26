import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

/**
 * Better Auth browser client. It talks to the Express server at
 * NEXT_PUBLIC_AUTH_URL (/api/auth/*) and sends the session cookie on
 * cross-origin requests (localhost:3000 -> localhost:5000).
 *
 * Custom user fields are declared here so `useSession()` is fully typed.
 * Keep this schema in sync with `user.additionalFields` in
 * backend/src/lib/auth.ts.
 */
export const authClient = createAuthClient({
 baseURL: process.env.NEXT_PUBLIC_AUTH_URL ?? "http://localhost:5000",
 fetchOptions: {
  credentials: "include",
 },
 plugins: [
  inferAdditionalFields({
   user: {
    role: { type: "string", required: false },
    status: { type: "string", required: false },
    cohortId: { type: "string", required: false },
    studentId: { type: "string", required: false },
    department: { type: "string", required: false },
    batchLabel: { type: "string", required: false },
    phone: { type: "string", required: false },
    isClubMember: { type: "boolean", required: false },
   },
  }),
 ],
});

export const {
 signIn,
 signUp,
 signOut,
 useSession,
 requestPasswordReset,
 resetPassword,
 changePassword,
} = authClient;

/**
 * Absolute frontend origin for redirect/callback URLs. Better Auth rejects
 * bare relative callback URLs when the frontend and API run on separate
 * origins, so every reset/callback link must be absolute.
 */
export function getAuthOrigin(): string {
 const configured =
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  "http://localhost:3000";
 if (typeof window !== "undefined" && window.location.origin) {
  return window.location.origin.replace(/\/+$/, "");
 }
 return configured.replace(/\/+$/, "");
}

/** Absolute URL sent to Better Auth as redirectTo for password resets. */
export function getResetPasswordRedirectUrl(): string {
 return `${getAuthOrigin()}/reset-password`;
}
