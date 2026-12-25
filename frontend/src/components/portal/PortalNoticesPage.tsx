"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaDate, formatDhakaRange } from "@/lib/dhakaTime";
import {
 ANNOUNCEMENT_SCOPE_LABEL,
 announcementSortUrgentFirst,
 portalApiPath,
} from "@/lib/portal";
import type {
 PortalAnnouncement,
 PortalAnnouncementsResponse,
 PortalEventsResponse,
} from "@/types/portal";
import type { EventItem } from "@/types/cms";
import {
 PORTAL_CARD,
 PortalBadge,
 PortalEmpty,
 PortalError,
 PortalLoading,
 PortalPageHeading,
} from "./PortalUi";

export function PortalNoticesPage() {
 const [announcements, setAnnouncements] = useState<PortalAnnouncement[]>([]);
 const [events, setEvents] = useState<EventItem[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const fetchNotices = useCallback(async () => {
  try {
   const [announcementResponse, eventResponse] = await Promise.all([
    api.get<PortalAnnouncementsResponse>(portalApiPath("/portal/announcements?limit=50")),
    api.get<PortalEventsResponse>(portalApiPath("/portal/events")),
   ]);
   return {
    announcements: announcementSortUrgentFirst(announcementResponse.items),
    events: eventResponse.items.filter((event) => event.status !== "past"),
    error: null as string | null,
   };
  } catch (cause) {
   return {
    announcements: [] as PortalAnnouncement[],
    events: [] as EventItem[],
    error: errorMessage(cause),
   };
  }
 }, []);

 const applyResult = useCallback(
  (result: Awaited<ReturnType<typeof fetchNotices>>) => {
   if (result.error) {
    setError(result.error);
    return;
   }
   setAnnouncements(result.announcements);
   setEvents(result.events);
   setError(null);
  },
  [],
 );

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   const result = await fetchNotices();
   if (!active) return;
   applyResult(result);
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [fetchNotices, applyResult]);

 async function retry() {
  setLoading(true);
  setError(null);
  const result = await fetchNotices();
  applyResult(result);
  setLoading(false);
 }

 if (loading) return <PortalLoading label="Loading notices and events" />;
 if (error) {
  return <PortalError message={error} onRetry={() => void retry()} />;
 }

 return (
  <div className="space-y-5">
   <PortalPageHeading
    title="Notices & Events"
    description="Club and batch notices, active reminders, and upcoming Career Club STEC events and programmes."
   />

   <div className="grid gap-5 lg:grid-cols-12">
    <section className={cn(PORTAL_CARD, "p-5 sm:p-6 lg:col-span-7")}>
     <h2 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-2xl">
      Notices
     </h2>
     <p className="mt-1 text-[13px] leading-6 text-ink-secondary">
      Active notices for everyone, all students, and your batch.
     </p>

     {announcements.length === 0 ? (
      <div className="mt-5">
       <PortalEmpty title="No active notices">
        <p>There are no active club or batch notices right now.</p>
       </PortalEmpty>
      </div>
     ) : (
      <div className="mt-5 space-y-3">
       {announcements.map((notice) => (
        <article
         key={notice.id}
         id={`notice-${notice.id}`}
         className={cn(
          "scroll-mt-24 rounded-lg px-4 py-4",
          notice.priority === "URGENT"
           ? "bg-amber-50/75"
           : "border border-hairline bg-canvas",
         )}
        >
         <div className="flex flex-wrap items-center gap-2">
          {notice.priority === "URGENT" ? (
           <PortalBadge label="Urgent" tone="bg-amber-100 text-amber-900" />
          ) : null}
          <span className="text-xs text-ink-muted">
           {ANNOUNCEMENT_SCOPE_LABEL[notice.scope] ?? "Club notice"}
           {notice.createdAt ? ` — ${formatDhakaDate(notice.createdAt)}` : ""}
          </span>
         </div>
         <h3 className="mt-1.5 font-display text-lg font-semibold leading-snug tracking-[-0.015em] text-ink">
          {notice.title}
         </h3>
         <p className="mt-2 whitespace-pre-line text-[13px] leading-6 text-ink-secondary">
          {notice.body}
         </p>
        </article>
       ))}
      </div>
     )}
    </section>

    <section className={cn(PORTAL_CARD, "p-5 sm:p-6 lg:col-span-5")}>
     <h2 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-2xl">
      Upcoming Events
     </h2>
     <p className="mt-1 text-[13px] leading-6 text-ink-secondary">
      Published club events, workshops, seminars, and campus programmes.
     </p>

     {events.length === 0 ? (
      <div className="mt-5">
       <PortalEmpty title="No upcoming events">
        <p>New club events and programmes will appear here once they are published.</p>
       </PortalEmpty>
      </div>
     ) : (
      <ul className="mt-5 divide-y divide-hairline border-y border-hairline">
       {events.map((event) => (
        <li key={event.id} className="py-4 first:pt-0 last:pb-0">
         <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs tabular-nums text-ink-muted">
           {formatDhakaRange(event.startAt, event.endAt)}
          </span>
          {event.visibility === "STUDENTS_ONLY" ? (
           <PortalBadge label="Students Only" tone="bg-accent-soft text-navy" />
          ) : null}
         </div>
         <h3 className="mt-1.5 font-display text-lg font-semibold leading-snug tracking-[-0.015em] text-ink">
          <Link href={`/events/${event.slug}`} className="transition-colors hover:text-navy">
           {event.title}
          </Link>
         </h3>
         {event.venue.trim() ? (
          <p className="mt-0.5 text-xs text-ink-muted">{event.venue}</p>
         ) : null}
         {event.shortSummary.trim() ? (
          <p className="mt-2 line-clamp-3 text-[13px] leading-6 text-ink-secondary">
           {event.shortSummary}
          </p>
         ) : null}
         <Link
          href={`/events/${event.slug}`}
          className="mt-2 inline-flex text-xs font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
         >
          View Details →
         </Link>
        </li>
       ))}
      </ul>
     )}
    </section>
   </div>
  </div>
 );
}
