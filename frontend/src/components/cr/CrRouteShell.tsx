"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { SITE_URL } from "@/config/site";
import { api, errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import type { AccountUser, MeResponse } from "@/types/api";
import type { SiteContent } from "@/types/cms";
import { CrShell } from "@/components/cr/CrShell";
import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";

const PRIMARY_BUTTON =
 "inline-flex items-center justify-center gap-2.5 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60";

const SECONDARY_BUTTON =
 "inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-canvas px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60";

const QUIET_LINK =
 "font-medium text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy";

/**
 * Shared access gate for /cr/**. Only APPROVED CR and ADMIN accounts enter
 * CrShell; visitors, students, and pending/rejected accounts see a calm
 * message with the right next link instead of failing API calls.
 */
export function CrRouteShell({ children }: { children: ReactNode }) {
 const { data: session, isPending: authPending } = authClient.useSession();
 const [settings, setSettings] = useState<SiteContent | null>(null);
 const [me, setMe] = useState<AccountUser | null>(null);
 const [loading, setLoading] = useState(false);
 const [error, setError] = useState<string | null>(null);
 const [busy, setBusy] = useState<"signin" | "signout" | null>(null);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const content = await api.get<SiteContent>("/public/site-content");
    if (active) setSettings(content);
   } catch {
    // Footer contact details are optional on access screens.
   }
  })();
  return () => {
   active = false;
  };
 }, []);

 const loadMe = useCallback(async () => {
  await Promise.resolve();
  setLoading(true);
  setError(null);
  try {
   const response = await api.get<MeResponse>("/me");
   setMe(response.user);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setLoading(false);
  }
 }, []);

 const sessionUserId = session?.user?.id ?? null;
 useEffect(() => {
  if (authPending || !sessionUserId) return;
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   await loadMe();
  })();
  return () => {
   active = false;
  };
 }, [authPending, sessionUserId, loadMe]);

 async function handleSignIn() {
  if (busy) return;
  setBusy("signin");
  setError(null);
  try {
   const result = await authClient.signIn.social({
    provider: "google",
    callbackURL: `${SITE_URL}/cr`,
    errorCallbackURL: `${SITE_URL}/cr`,
   });
   if (result.error) {
    setError(result.error.message ?? "We couldn't start Google sign-in. Please try again.");
   }
  } catch {
   setError("We couldn't start Google sign-in. Please try again.");
  } finally {
   setBusy(null);
  }
 }

 async function handleSignOut() {
  if (busy) return;
  setBusy("signout");
  setError(null);
  try {
   await authClient.signOut();
   setMe(null);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setBusy(null);
  }
 }

 const status = me?.status;
 const role = me?.role ?? "STUDENT";
 const approved = status === "APPROVED";
 const allowedRole = role === "CR" || role === "ADMIN";

 if (approved && allowedRole && me) {
  return <CrShell user={me}>{children}</CrShell>;
 }

 const onboardingComplete = Boolean(
  me?.studentId?.trim() && me?.department?.trim() && me?.batchLabel?.trim(),
 );

 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   <Navbar />

   <main className="flex-1">
    <section className="mx-auto w-full max-w-3xl px-5 py-12 sm:px-8 lg:py-20">
     {authPending || (session && !me && !error) ? (
      <div
       className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10"
       aria-busy="true"
       aria-label="Checking your CR Panel access"
      >
       <div className="h-4 w-28 animate-pulse rounded bg-surface" />
       <div className="mt-4 h-10 w-full max-w-md animate-pulse rounded-lg bg-surface" />
       <div className="mt-4 h-5 w-full max-w-lg animate-pulse rounded bg-surface" />
      </div>
     ) : !session ? (
      <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10 lg:p-12">
       <p className="text-sm font-medium text-ink-muted">Career Club STEC</p>
       <h1 className="mt-4 max-w-[15ch] text-balance font-display text-[clamp(2.2rem,4.4vw,3.4rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-ink">
        CR Panel
       </h1>
       <p className="mt-5 max-w-[52ch] text-[15px] leading-7 text-ink-muted">
        Sign in with your Google account to open the CR Panel. This area is
        for Class Representatives and club admins.
       </p>
       <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
         type="button"
         onClick={() => void handleSignIn()}
         disabled={busy !== null}
         className={PRIMARY_BUTTON}
        >
         {busy === "signin" ? "Taking you to Google..." : "Sign In with Google"}
        </button>
        <Link href="/portal" className={SECONDARY_BUTTON}>
         Student Portal
        </Link>
        <Link href="/join" className={QUIET_LINK}>
         Join the Club
        </Link>
       </div>
       {error ? (
        <p role="alert" className="mt-4 text-sm leading-6 text-claret">
         {error}
        </p>
       ) : null}
      </div>
     ) : !me ? (
      <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10">
       <h1 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink">
        We couldn&apos;t load your account
       </h1>
       <p className="mt-3 text-sm leading-6 text-ink-muted">
        {error ?? "Please try again in a moment."}
       </p>
       <button
        type="button"
        onClick={() => void loadMe()}
        disabled={loading}
        className={cn(PRIMARY_BUTTON, "mt-6")}
       >
        {loading ? "Checking..." : "Try Again"}
       </button>
      </div>
     ) : !approved ? (
      <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10 lg:p-12">
       <p className="text-sm font-medium text-ink-muted">CR Panel</p>
       <h1 className="mt-4 max-w-[18ch] text-balance font-display text-[clamp(2.2rem,4.4vw,3.4rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-ink">
        {status === "REJECTED"
         ? "Your account is not approved."
         : "Your account is still waiting for approval."}
       </h1>
       <p className="mt-5 max-w-[54ch] text-[15px] leading-7 text-ink-muted">
        {status === "REJECTED"
         ? "The CR Panel opens only for approved Class Representatives and club admins. You can update your sign-up details or use the Student Portal for status."
         : onboardingComplete
          ? "Once a CR or Admin approves your student account, you can use the Student Portal. The CR Panel is only for the batch CR and club admins."
          : "Finish your student sign-up first. The CR Panel opens only for approved Class Representatives and club admins."}
       </p>
       {status === "REJECTED" && me.rejectedReason ? (
        <p className="mt-5 rounded-lg bg-claret/10 px-4 py-3 text-sm leading-6 text-claret">
         {me.rejectedReason}
        </p>
       ) : null}
       <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link href="/join" className={PRIMARY_BUTTON}>
         {status === "REJECTED" ? "Update My Details" : "Check Sign-Up Status"}
        </Link>
        <Link href="/portal" className={SECONDARY_BUTTON}>
         Open Student Portal
        </Link>
        <button
         type="button"
         onClick={() => void handleSignOut()}
         disabled={busy !== null}
         className={SECONDARY_BUTTON}
        >
         {busy === "signout" ? "Signing out..." : "Sign Out"}
        </button>
       </div>
      </div>
     ) : (
      <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10 lg:p-12">
       <p className="text-sm font-medium text-ink-muted">CR Panel</p>
       <h1 className="mt-4 max-w-[18ch] text-balance font-display text-[clamp(2.2rem,4.4vw,3.4rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-ink">
        This area is for Class Representatives.
       </h1>
       <p className="mt-5 max-w-[54ch] text-[15px] leading-7 text-ink-muted">
        Your account is a student account. Use the Student Portal for your
        classes, routine, notes, notices, and events. If you are the CR for
        your batch, ask a club admin to assign your CR role.
       </p>
       <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link href="/portal" className={PRIMARY_BUTTON}>
         Open Student Portal
        </Link>
        <button
         type="button"
         onClick={() => void handleSignOut()}
         disabled={busy !== null}
         className={SECONDARY_BUTTON}
        >
         {busy === "signout" ? "Signing out..." : "Sign Out"}
        </button>
       </div>
      </div>
     )}
    </section>
   </main>

   <Footer settings={settings} />
  </div>
 );
}
