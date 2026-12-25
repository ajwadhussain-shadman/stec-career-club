"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Career Club STEC (CCS)";
const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

/**
 * Minimal end-to-end auth check for the scaffold:
 *   - "Continue with Google" starts Better Auth's Google OAuth flow and
 *     returns to NEXT_PUBLIC_SITE_URL after sign-in.
 *   - When a session exists, the card shows name, email, role and approval
 *     status, and provides a Sign Out button.
 */
export function AuthSmokeTest() {
  const { data: session, isPending, refetch } = authClient.useSession();
  const [busy, setBusy] = useState<"google" | "signout" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setError(null);
    setBusy("google");
    try {
      const { error: signInError } = await authClient.signIn.social({
        provider: "google",
        callbackURL: siteUrl,
      });

      if (signInError) {
        setError(signInError.message ?? "Could not start Google Sign-In.");
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not start Google Sign-In.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleSignOut() {
    setError(null);
    setBusy("signout");
    try {
      const { error: signOutError } = await authClient.signOut();

      if (signOutError) {
        setError(signOutError.message ?? "Could not sign out.");
      }

      await refetch();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign out.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
        {appName}
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
        Google Sign-In smoke test
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Sign in with Google to verify Better Auth end-to-end. New accounts start
        as <span className="font-medium text-slate-800">STUDENT</span> with{" "}
        <span className="font-medium text-slate-800">PENDING</span> approval.
      </p>

      <div className="mt-6">
        {isPending ? (
          <div
            className="h-28 animate-pulse rounded-xl bg-slate-100"
            aria-label="Checking your session"
          />
        ) : session ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Signed in
            </p>

            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-slate-500">Name</dt>
                <dd className="font-medium text-slate-900">
                  {session.user.name}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="break-all font-medium text-slate-900">
                  {session.user.email}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-slate-500">Role</dt>
                  <dd className="mt-1">
                    <span className="inline-flex rounded-md bg-emerald-100 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-800">
                      {session.user.role}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Approval status</dt>
                  <dd className="mt-1">
                    <span className="inline-flex rounded-md bg-amber-100 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800">
                      {session.user.status}
                    </span>
                  </dd>
                </div>
              </div>
            </dl>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={busy !== null}
              className="mt-5 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy === "signout" ? "Signing out..." : "Sign out"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={busy !== null}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy === "google" ? "Redirecting to Google..." : "Continue with Google"}
          </button>
        )}
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}
