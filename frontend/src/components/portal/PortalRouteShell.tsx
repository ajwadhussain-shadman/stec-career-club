"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ToastProvider } from "@/components/admin/Toast";
import { PortalShell } from "@/components/portal/PortalShell";
import {
 AccountStatusCard,
 resolveUnauthorizedKind,
} from "@/components/portal/AccountStatusCard";
import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { subscribeAccountChanged } from "@/lib/accountEvents";
import { api, errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import type { AccountUser, MeResponse } from "@/types/api";
import type { SiteContent } from "@/types/cms";

const PRIMARY_BUTTON =
 "inline-flex items-center justify-center gap-2.5 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Shared auth/status gate for every /portal/** route. Members only enter the
 * PortalShell when /me reports APPROVED; everyone else sees the clear
 * Unauthorized status card with sign-in, approval status, and Department &
 * Batch update options.
 */
export function PortalRouteShell({ children }: { children: ReactNode }) {
 const { data: session, isPending: authPending } = authClient.useSession();
 const [settings, setSettings] = useState<SiteContent | null>(null);
 const [me, setMe] = useState<AccountUser | null>(null);
 const [loading, setLoading] = useState(false);
 const [error, setError] = useState<string | null>(null);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const content = await api.get<SiteContent>("/public/site-content");
    if (active) setSettings(content);
   } catch {
    // Footer contact details are optional here.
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

 useEffect(() => {
  return subscribeAccountChanged(() => {
   setMe(null);
   void loadMe();
  });
 }, [loadMe]);

 const approved = me?.status === "APPROVED";

 let content: ReactNode;
 if (approved && me) {
  content = <PortalShell user={me}>{children}</PortalShell>;
 } else {
  content = (
   <div className="flex min-h-screen flex-col bg-canvas-alt">
    <Navbar />
    <main className="flex-1">
     <section className="mx-auto w-full max-w-4xl px-5 py-12 sm:px-8 lg:py-20">
      {authPending || (session && !me && !error) ? (
       <div
        className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10"
        aria-busy="true"
        aria-label="Checking your student portal access"
       >
        <div className="h-4 w-32 animate-pulse rounded bg-surface" />
        <div className="mt-4 h-10 w-full max-w-md animate-pulse rounded-lg bg-surface" />
        <div className="mt-4 h-5 w-full max-w-lg animate-pulse rounded bg-surface" />
        <div className="mt-8 h-11 w-44 animate-pulse rounded-lg bg-surface" />
       </div>
      ) : !session ? (
       <AccountStatusCard kind="signedOut" callbackPath="/portal" />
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
      ) : (
       <AccountStatusCard
        kind={resolveUnauthorizedKind(me)}
        me={me}
        callbackPath="/portal"
        onSignedOut={() => setMe(null)}
        onCheckStatus={() => void loadMe()}
        checking={loading}
       />
      )}
     </section>
    </main>
    <Footer settings={settings} />
   </div>
  );
 }

 return <ToastProvider>{content}</ToastProvider>;
}
