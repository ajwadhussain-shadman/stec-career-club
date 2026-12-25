"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { SITE_URL } from "@/config/site";

/**
 * Quiet secondary account control beside the primary Navbar button:
 * - Signed out: Google sign-in (existing members land in the portal; new
 *   visitors can finish sign-up from there).
 * - Signed in: sign out.
 */
export function AuthButton() {
 const { data: session, isPending } = authClient.useSession();
 const [busy, setBusy] = useState<"signin" | "signout" | null>(null);
 const [error, setError] = useState<string | null>(null);

 async function handleSignIn() {
  setError(null);
  setBusy("signin");
  try {
   const result = await authClient.signIn.social({
    provider: "google",
    callbackURL: `${SITE_URL}/portal`,
    errorCallbackURL: `${SITE_URL}/portal`,
   });
   if (result.error) {
    setError(result.error.message ?? "Could not start Google sign-in.");
   }
  } catch {
   setError("Could not start Google sign-in.");
  } finally {
   setBusy(null);
  }
 }

 async function handleSignOut() {
  setError(null);
  setBusy("signout");
  try {
   await authClient.signOut();
  } catch {
   setError("Could not sign out.");
  } finally {
   setBusy(null);
  }
 }

 if (isPending) {
  return (
   <span
    aria-hidden
    className="inline-block h-8 w-16 animate-pulse rounded-lg bg-surface"
   />
  );
 }

 if (!session) {
  return (
   <div className="flex flex-col items-end gap-1">
    <button
     type="button"
     onClick={handleSignIn}
     disabled={busy !== null}
     title="Sign in with Google"
     className="inline-flex items-center rounded-lg px-3 py-2 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-canvas hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60"
    >
     {busy === "signin" ? "Redirecting..." : "Sign In"}
    </button>
    {error ? (
     <span role="alert" className="max-w-[22ch] text-right text-[11px] text-claret">
      {error}
     </span>
    ) : null}
   </div>
  );
 }

 return (
  <div className="flex flex-col items-end gap-1">
   <button
    type="button"
    onClick={handleSignOut}
    disabled={busy !== null}
    className="inline-flex items-center rounded-lg px-3 py-2 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-canvas hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60"
   >
    {busy === "signout" ? "Signing out..." : "Sign Out"}
   </button>
   {error ? (
    <span role="alert" className="max-w-[22ch] text-right text-[11px] text-claret">
     {error}
    </span>
   ) : null}
  </div>
 );
}
