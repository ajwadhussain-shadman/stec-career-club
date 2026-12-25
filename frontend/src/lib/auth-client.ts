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
    role: { type: "string" },
    status: { type: "string" },
    cohortId: { type: "string", required: false },
    studentId: { type: "string", required: false },
    department: { type: "string", required: false },
    batchLabel: { type: "string", required: false },
    phone: { type: "string", required: false },
    isClubMember: { type: "boolean" },
   },
  }),
 ],
});

export const { signIn, signOut, useSession } = authClient;
