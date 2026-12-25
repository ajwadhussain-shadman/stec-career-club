import { formatDhakaStamp } from "@/lib/dhakaTime";

/** Short readable notification timestamp in Dhaka time. */
export function formatNotificationTime(
 iso: string | null | undefined,
 nowMs: number = Date.now(),
): string {
 if (!iso) return "";
 const date = new Date(iso);
 if (Number.isNaN(date.getTime())) return "";
 const diff = Math.max(0, nowMs - date.getTime());
 if (diff < 60_000) return "Just now";
 if (diff < 3_600_000) {
  const mins = Math.max(1, Math.floor(diff / 60_000));
  return `${mins} min ago`;
 }
 if (diff < 86_400_000) {
  const hours = Math.floor(diff / 3_600_000);
  return `${hours} hr ago`;
 }
 return formatDhakaStamp(iso);
}

const NOTIFICATIONS_CHANGED_EVENT = "ccs:notifications-changed";

/** Lets the bell and the full notifications page keep their unread state in sync. */
export function notifyNotificationsChanged(): void {
 if (typeof window !== "undefined") {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
 }
}

export function subscribeNotificationsChanged(listener: () => void): () => void {
 if (typeof window === "undefined") return () => undefined;
 window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, listener);
 return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, listener);
}
