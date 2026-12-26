"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

/**
 * Quiet secondary account control beside the primary Navbar button:
 * - Signed out: opens the sign-in page (Google or email + password).
 * - Signed in: sign out.
 */
export function AuthButton() {
 const { data: session, isPending } = authClient.useSession();
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState<string | null>(null);

 async function handleSignOut() {
  setError(null);
  setBusy(true);
  try {
   await authClient.signOut();
  } catch {
   setError("Could not sign out.");
  } finally {
   setBusy(false);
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
   <Link
    href="/login"
    className="inline-flex items-center rounded-lg px-3 py-2 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-canvas hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
   >
    Sign In
   </Link>
  );
 }

 return (
  <div className="flex flex-col items-end gap-1">
   <button
    type="button"
    onClick={handleSignOut}
    disabled={busy}
    className="inline-flex items-center rounded-lg px-3 py-2 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-canvas hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60"
   >
    {busy ? "Signing out..." : "Sign Out"}
   </button>
   {error ? (
    <span role="alert" className="max-w-[22ch] text-right text-[11px] text-claret">
     {error}
    </span>
   ) : null}
  </div>
 );
}
