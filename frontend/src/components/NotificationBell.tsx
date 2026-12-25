"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import {
 formatNotificationTime,
 notifyNotificationsChanged,
 subscribeNotificationsChanged,
} from "@/lib/notifications";
import type {
 NotificationItem,
 NotificationListResponse,
 NotificationUnreadCountResponse,
} from "@/types/notifications";

export function NotificationRow({
 item,
 onOpen,
 compact = true,
}: {
 item: NotificationItem;
 onOpen: (item: NotificationItem) => void;
 compact?: boolean;
}) {
 return (
  <button
   type="button"
   onClick={() => onOpen(item)}
   className={cn(
    "flex w-full items-start border-b border-hairline border-l-2 px-4 py-3 text-left transition-colors hover:bg-surface",
    item.isRead
     ? "border-l-transparent bg-canvas"
     : "border-l-navy bg-surface",
   )}
  >
   <span className="min-w-0 flex-1">
    <span
     className={cn(
      "block text-[13px] leading-5 text-ink",
      item.isRead ? "font-medium" : "font-semibold",
     )}
    >
     {item.title}
    </span>
    <span
     className={cn(
      "mt-0.5 block text-xs leading-5 text-ink-secondary",
      compact && "line-clamp-2",
     )}
    >
     {item.message}
    </span>
    <span className="mt-1 block text-[11px] tabular-nums text-ink-muted">
     {formatNotificationTime(item.createdAt)}
    </span>
   </span>
  </button>
 );
}

export function NotificationBell({ className }: { className?: string }) {
 const { data: session, isPending } = authClient.useSession();
 const pathname = usePathname();
 const router = useRouter();
 const [open, setOpen] = useState(false);
 const [unreadCount, setUnreadCount] = useState(0);
 const [items, setItems] = useState<NotificationItem[]>([]);
 const [listLoading, setListLoading] = useState(false);
 const [listError, setListError] = useState<string | null>(null);
 const [markingAll, setMarkingAll] = useState(false);
 const rootRef = useRef<HTMLDivElement | null>(null);
 const signedIn = Boolean(session);
 const userId = session?.user?.id ?? "";

 useEffect(() => {
  if (!signedIn) return;
  let active = true;
  const refresh = async () => {
   try {
    const response = await api.get<NotificationUnreadCountResponse>(
     "/notifications/unread-count",
    );
    if (active) setUnreadCount(response.unreadCount);
   } catch {
    // Silent polling failure; the next focus or route change retries.
   }
  };
  void refresh();
  const timer = window.setInterval(() => {
   if (document.visibilityState === "visible") void refresh();
  }, 60_000);
  const onFocus = () => {
   if (document.visibilityState === "visible") void refresh();
  };
  const onVisibility = () => {
   if (document.visibilityState === "visible") void refresh();
  };
  window.addEventListener("focus", onFocus);
  document.addEventListener("visibilitychange", onVisibility);
  const unsubscribe = subscribeNotificationsChanged(() => {
   void refresh();
  });
  return () => {
   active = false;
   unsubscribe();
   window.clearInterval(timer);
   window.removeEventListener("focus", onFocus);
   document.removeEventListener("visibilitychange", onVisibility);
  };
 }, [signedIn, userId, pathname]);

 useEffect(() => {
  if (!open) return;
  const onKey = (event: KeyboardEvent) => {
   if (event.key === "Escape") setOpen(false);
  };
  const onPointerDown = (event: MouseEvent) => {
   if (
    rootRef.current &&
    event.target instanceof Node &&
    !rootRef.current.contains(event.target)
   ) {
    setOpen(false);
   }
  };
  window.addEventListener("keydown", onKey);
  document.addEventListener("mousedown", onPointerDown);
  return () => {
   window.removeEventListener("keydown", onKey);
   document.removeEventListener("mousedown", onPointerDown);
  };
 }, [open]);

 if (isPending || !session) return null;

 async function loadItems() {
  setListLoading(true);
  setListError(null);
  try {
   const response = await api.get<NotificationListResponse>(
    "/notifications?limit=12&page=1",
   );
   setItems(response.items);
   setUnreadCount(response.unreadCount);
  } catch (cause) {
   setListError(errorMessage(cause));
  } finally {
   setListLoading(false);
  }
 }

 function togglePanel() {
  const next = !open;
  setOpen(next);
  if (next) void loadItems();
 }

 async function handleItemClick(item: NotificationItem) {
  setOpen(false);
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

 async function markAllRead() {
  if (markingAll || unreadCount === 0) return;
  setMarkingAll(true);
  setListError(null);
  try {
   await api.patch("/notifications/read-all", {});
   setItems((previous) =>
    previous.map((entry) => ({
     ...entry,
     isRead: true,
     readAt: entry.readAt ?? new Date().toISOString(),
    })),
   );
   setUnreadCount(0);
   notifyNotificationsChanged();
  } catch (cause) {
   setListError(errorMessage(cause));
  } finally {
   setMarkingAll(false);
  }
 }

 return (
  <div ref={rootRef} className={cn("relative", className)}>
   <button
    type="button"
    onClick={togglePanel}
    aria-label={`Notifications (${unreadCount} unread)`}
    aria-expanded={open}
    aria-haspopup="true"
    aria-controls="notification-bell-panel"
    className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hairline bg-canvas text-ink-secondary transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
   >
    <svg
     aria-hidden
     viewBox="0 0 20 20"
     className="h-4 w-4"
     fill="none"
     stroke="currentColor"
     strokeWidth="1.5"
     strokeLinecap="round"
     strokeLinejoin="round"
    >
     <path d="M10 2.75A4.25 4.25 0 0 0 5.75 7v2.36c0 .66-.24 1.3-.68 1.8L4 12.5h12l-1.07-1.34a2.74 2.74 0 0 1-.68-1.8V7A4.25 4.25 0 0 0 10 2.75Z" />
     <path d="M8 15a2.1 2.1 0 0 0 4 0" />
    </svg>
    {unreadCount > 0 ? (
     <span className="absolute -right-1 -top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-md bg-navy px-1 text-[10px] font-semibold leading-none tabular-nums text-white">
      {unreadCount > 99 ? "99+" : unreadCount}
     </span>
    ) : null}
   </button>

   {open ? (
    <div
     id="notification-bell-panel"
     className="absolute right-0 top-[calc(100%+0.5rem)] z-[85] w-[22rem] max-w-[calc(100vw-1rem)] overflow-hidden rounded-lg border border-hairline bg-canvas shadow-[0_12px_30px_rgba(17,21,28,0.12)]"
    >
     <div className="flex items-center justify-between gap-3 border-b border-hairline px-4 py-3">
      <p className="font-display text-sm font-semibold text-ink">Notifications</p>
      {unreadCount > 0 ? (
       <button
        type="button"
        disabled={markingAll}
        onClick={() => void markAllRead()}
        className="text-xs font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy disabled:cursor-not-allowed disabled:opacity-60"
       >
        {markingAll ? "Marking..." : "Mark all read"}
       </button>
      ) : null}
     </div>

     <div className="max-h-[min(24rem,65vh)] overflow-y-auto">
      {listLoading && items.length === 0 ? (
       <div className="space-y-2 p-4" aria-busy="true">
        <div className="h-14 animate-pulse rounded-md bg-surface" />
        <div className="h-14 animate-pulse rounded-md bg-surface" />
        <div className="h-14 animate-pulse rounded-md bg-surface" />
       </div>
      ) : listError && items.length === 0 ? (
       <div className="px-4 py-5 text-xs leading-5 text-ink-secondary">
        <p role="alert">{listError}</p>
        <button
         type="button"
         onClick={() => void loadItems()}
         className="mt-2 font-semibold text-navy underline decoration-line-strong underline-offset-4"
        >
         Try again
        </button>
       </div>
      ) : items.length === 0 ? (
       <p className="px-4 py-6 text-center text-xs leading-5 text-ink-muted">
        You&apos;re all caught up. New updates for your role will appear here.
       </p>
      ) : (
       items.map((item) => (
        <NotificationRow
         key={item.id}
         item={item}
         onOpen={(entry) => void handleItemClick(entry)}
        />
       ))
      )}
     </div>

     <div className="border-t border-hairline px-4 py-2.5">
      <Link
       href="/notifications"
       onClick={() => setOpen(false)}
       className="text-xs font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
      >
       View all notifications
      </Link>
     </div>
    </div>
   ) : null}
  </div>
 );
}
