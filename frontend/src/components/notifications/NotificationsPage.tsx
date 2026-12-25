"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { NotificationRow } from "@/components/NotificationBell";
import { ToastProvider } from "@/components/admin/Toast";
import { Button, Notice } from "@/components/admin/ui";
import {
 AccountStatusCard,
 resolveUnauthorizedKind,
} from "@/components/portal/AccountStatusCard";
import { PortalShell } from "@/components/portal/PortalShell";
import {
 PORTAL_CARD,
 PORTAL_PRIMARY_BUTTON,
 PortalEmpty,
 PortalPageHeading,
} from "@/components/portal/PortalUi";
import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { SITE_URL } from "@/config/site";
import { subscribeAccountChanged } from "@/lib/accountEvents";
import { api, errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { notifyNotificationsChanged } from "@/lib/notifications";
import type { AccountUser, MeResponse } from "@/types/api";
import type { SiteContent } from "@/types/cms";
import type { NotificationItem, NotificationListResponse } from "@/types/notifications";

async function fetchNotificationPage(
 page: number,
 status: "all" | "unread",
): Promise<NotificationListResponse> {
 const params = new URLSearchParams({ page: String(page), limit: "20" });
 if (status === "unread") params.set("unreadOnly", "true");
 return api.get<NotificationListResponse>(`/notifications?${params.toString()}`);
}

function NotificationsPanel({
 title = "Notifications",
}: {
 title?: string;
}) {
 const router = useRouter();
 const [tab, setTab] = useState<"all" | "unread">("all");
 const [items, setItems] = useState<NotificationItem[]>([]);
 const [unreadCount, setUnreadCount] = useState(0);
 const [page, setPage] = useState(1);
 const [hasMore, setHasMore] = useState(false);
 const [loading, setLoading] = useState(true);
 const [loadingMore, setLoadingMore] = useState(false);
 const [error, setError] = useState<string | null>(null);
 const [markingAll, setMarkingAll] = useState(false);
 const [reloadKey, setReloadKey] = useState(0);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   try {
    const response = await fetchNotificationPage(1, tab);
    if (!active) return;
    setItems(response.items);
    setUnreadCount(response.unreadCount);
    setPage(1);
    setHasMore(response.hasMore);
    setError(null);
   } catch (cause) {
    if (active) setError(errorMessage(cause));
   } finally {
    if (active) setLoading(false);
   }
  })();
  return () => {
   active = false;
  };
 }, [tab, reloadKey]);

 async function loadMore() {
  if (loadingMore || !hasMore) return;
  setLoadingMore(true);
  setError(null);
  try {
   const nextPage = page + 1;
   const response = await fetchNotificationPage(nextPage, tab);
   setItems((previous) => [...previous, ...response.items]);
   setUnreadCount(response.unreadCount);
   setPage(nextPage);
   setHasMore(response.hasMore);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setLoadingMore(false);
  }
 }

 async function markAllRead() {
  if (markingAll || unreadCount === 0) return;
  setMarkingAll(true);
  setError(null);
  try {
   await api.patch("/notifications/read-all", {});
   if (tab === "unread") {
    setItems([]);
    setHasMore(false);
   } else {
    setItems((previous) =>
     previous.map((item) => ({
      ...item,
      isRead: true,
      readAt: item.readAt ?? new Date().toISOString(),
     })),
    );
   }
   setUnreadCount(0);
   notifyNotificationsChanged();
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setMarkingAll(false);
  }
 }

 function openItem(item: NotificationItem) {
  if (!item.isRead) {
   setItems((previous) =>
    previous.map((entry) =>
     entry.id === item.id ? { ...entry, isRead: true } : entry,
    ),
   );
   setUnreadCount((count) => Math.max(0, count - 1));
   void api
    .patch(`/notifications/${item.id}/read`, {})
    .then(notifyNotificationsChanged)
    .catch(() => undefined);
  }
  router.push(item.href);
 }

 return (
  <div className="space-y-5">
   <PortalPageHeading
    title={title}
    description="Updates about your account, batch, classes, notes and club activity appear here."
   />

   <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
    <div role="tablist" aria-label="Notification filters" className="flex flex-wrap gap-1">
     {(
      [
       { value: "all", label: "All" },
       { value: "unread", label: "Unread" },
      ] as const
     ).map((item) => (
      <button
       key={item.value}
       type="button"
       role="tab"
       aria-selected={tab === item.value}
       onClick={() => setTab(item.value)}
       className={
        "border-b-2 px-3.5 py-2 text-[13px] font-medium transition-colors " +
        (tab === item.value
         ? "border-navy text-navy"
         : "border-transparent text-ink-muted hover:text-navy")
       }
      >
       {item.label}
      </button>
     ))}
    </div>
    {unreadCount > 0 ? (
     <Button
      variant="secondary"
      size="sm"
      disabled={markingAll}
      onClick={() => void markAllRead()}
     >
      {markingAll ? "Marking..." : "Mark all read"}
     </Button>
    ) : null}
   </div>

   {error && items.length > 0 ? <Notice tone="error">{error}</Notice> : null}

   {loading ? (
    <div className="space-y-3" aria-busy="true">
     {[0, 1, 2].map((item) => (
      <div key={item} className="h-20 animate-pulse rounded-lg bg-surface" />
     ))}
    </div>
   ) : items.length === 0 ? (
    error ? (
     <PortalEmpty title="We couldn't load notifications">
      <p role="alert">{error}</p>
      <button
       type="button"
       onClick={() => setReloadKey((value) => value + 1)}
       className="mt-3 text-xs font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
      >
       Try again
      </button>
     </PortalEmpty>
    ) : (
     <PortalEmpty
      title={tab === "unread" ? "No unread notifications" : "No notifications yet"}
     >
      <p>You&apos;re all caught up. New updates for your role will appear here.</p>
     </PortalEmpty>
    )
   ) : (
    <div className="overflow-hidden border-y border-hairline bg-canvas">
     {items.map((item) => (
      <NotificationRow
       key={item.id}
       item={item}
       onOpen={openItem}
       compact={false}
      />
     ))}
    </div>
   )}

   {hasMore ? (
    <div className="flex justify-center">
     <Button
      variant="secondary"
      disabled={loadingMore}
      onClick={() => void loadMore()}
     >
      {loadingMore ? "Loading..." : "Load more"}
     </Button>
    </div>
   ) : null}
  </div>
 );
}

function SignedOutPrompt() {
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState<string | null>(null);

 async function signIn() {
  setError(null);
  setBusy(true);
  try {
   const result = await authClient.signIn.social({
    provider: "google",
    callbackURL: `${SITE_URL}/notifications`,
    errorCallbackURL: `${SITE_URL}/notifications`,
   });
   if (result.error) {
    setError(result.error.message ?? "We couldn't start Google sign-in. Please try again.");
   }
  } catch {
   setError("We couldn't start Google sign-in. Please try again.");
  } finally {
   setBusy(false);
  }
 }

 return (
  <div className="rounded-2xl border border-hairline bg-canvas p-8 sm:p-10">
   <p className="text-sm font-medium text-ink-muted">Career Club STEC</p>
   <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink">
    Sign in to see your notifications
   </h1>
   <p className="mt-3 max-w-[54ch] text-sm leading-6 text-ink-secondary">
    Use the same Google account you use for the club. Your updates are private
    to your account and batch.
   </p>
   <button
    type="button"
    disabled={busy}
    onClick={() => void signIn()}
    className={`${PORTAL_PRIMARY_BUTTON} mt-6`}
   >
    {busy ? "Taking you to Google..." : "Sign In with Google"}
   </button>
   {error ? (
    <p role="alert" className="mt-3 text-xs leading-5 text-claret">
     {error}
    </p>
   ) : null}
  </div>
 );
}

function PublicNotificationsLayout({
 settings,
 children,
}: {
 settings: SiteContent | null;
 children: ReactNode;
}) {
 return (
  <ToastProvider>
   <div className="flex min-h-screen flex-col bg-canvas-alt">
    <Navbar />
    <main className="flex-1">
     <section className="mx-auto w-full max-w-4xl px-5 py-12 sm:px-8 lg:py-20">
      {children}
     </section>
    </main>
    <Footer settings={settings} />
   </div>
  </ToastProvider>
 );
}

export function NotificationsPage() {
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
    // Footer contact details are optional on this page.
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
   void loadMe();
  });
 }, [loadMe]);

 if (authPending) {
  return (
   <div className="flex min-h-screen items-center justify-center bg-canvas-alt px-5">
    <div
     className="h-44 w-full max-w-md animate-pulse rounded-2xl border border-hairline bg-canvas"
     aria-busy="true"
     aria-label="Checking your account"
    />
   </div>
  );
 }

 if (!session) {
  return (
   <PublicNotificationsLayout settings={settings}>
    <SignedOutPrompt />
   </PublicNotificationsLayout>
  );
 }

 if (!me) {
  return (
   <PublicNotificationsLayout settings={settings}>
    {error ? (
     <div className={`${PORTAL_CARD} p-8`}>
      <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink">
       We couldn&apos;t load your account
      </h1>
      <p role="alert" className="mt-2 text-sm leading-6 text-ink-secondary">
       {error}
      </p>
      <button
       type="button"
       onClick={() => void loadMe()}
       disabled={loading}
       className={`${PORTAL_PRIMARY_BUTTON} mt-5`}
      >
       {loading ? "Trying..." : "Try Again"}
      </button>
     </div>
    ) : (
     <div className="space-y-3" aria-busy="true">
      <div className="h-36 animate-pulse rounded-2xl bg-surface" />
      <div className="h-24 animate-pulse rounded-2xl bg-surface" />
     </div>
    )}
   </PublicNotificationsLayout>
  );
 }

 if (me.status === "APPROVED") {
  return (
   <PortalShell user={me}>
    <NotificationsPanel />
   </PortalShell>
  );
 }

 return (
  <PublicNotificationsLayout settings={settings}>
   <div className="space-y-5">
    <AccountStatusCard
     kind={resolveUnauthorizedKind(me)}
     me={me}
     callbackPath="/notifications"
     onSignedOut={() => setMe(null)}
     onCheckStatus={() => void loadMe()}
     checking={loading}
    />
    <NotificationsPanel title="Your Notifications" />
   </div>
  </PublicNotificationsLayout>
 );
}
