"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/admin/Toast";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaDateShort, formatDhakaRange } from "@/lib/dhakaTime";
import {
 ANNOUNCEMENT_SCOPE_LABEL,
 cohortLine,
 copyTextToClipboard,
 formatPortalTime,
 portalApiPath,
} from "@/lib/portal";
import { buildDailyDayCopyText } from "@/lib/routine";
import type { PortalOverview } from "@/types/portal";
import { DailyDayCard } from "./DailyDayCard";
import {
 PORTAL_CARD,
 PORTAL_PRIMARY_BUTTON,
 PORTAL_QUIET_BUTTON,
 PortalBadge,
 PortalError,
 PortalLoading,
} from "./PortalUi";

export function PortalTodayPage() {
 const { toast } = useToast();
 const [data, setData] = useState<PortalOverview | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const fetchOverview = useCallback(async () => {
  try {
   const response = await api.get<PortalOverview>(portalApiPath("/portal/overview"));
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null as PortalOverview | null, error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   const result = await fetchOverview();
   if (!active) return;
   if (result.response) {
    setData(result.response);
    setError(null);
   } else {
    setError(result.error);
   }
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [fetchOverview]);

 async function retry() {
  setLoading(true);
  setError(null);
  const result = await fetchOverview();
  if (result.response) {
   setData(result.response);
   setError(null);
  } else {
   setError(result.error);
  }
  setLoading(false);
 }

 async function copyToday() {
  if (!data) return;
  const copied = await copyTextToClipboard(
   buildDailyDayCopyText({
    cohort: data.cohort,
    date: data.today.date,
    status: data.today.status,
    classes: data.today.classes,
    offDayReason: data.today.offDayReason,
    generalNote: data.today.generalNote,
    publishedAt: data.today.publishedAt,
    updatedByName: data.today.updatedByName,
    updatedByRole: data.today.updatedByRole,
   }),
  );
  toast(
   copied
    ? "Copied. You can now paste it into WhatsApp or Messenger."
    : "Your browser blocked copying. Please try again.",
   copied ? "success" : "error",
  );
 }

 if (loading) return <PortalLoading label="Loading today at a glance" />;
 if (error || !data) {
  return <PortalError message={error ?? "We couldn't load today's page."} onRetry={() => void retry()} />;
 }

 const firstName = data.profile.name.trim().split(/\s+/)[0] || "there";
 const showAdminNoCohortNote = data.profile.role === "ADMIN" && !data.cohort;
 const today = data.today;
 const tomorrow = data.tomorrow;

 return (
  <div className="space-y-5">
   <div>
    <h1 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink">
     Welcome back, {firstName}
    </h1>
    <p className="mt-1.5 text-sm font-medium text-ink-secondary">
     {cohortLine(data.cohort)}
    </p>
    <p className="mt-1 text-xs tabular-nums text-ink-muted">
     Current time in Dhaka: {formatPortalTime(today.time)}
    </p>
   </div>

   <section
    className={cn(
     PORTAL_CARD,
     "flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6",
    )}
   >
    <div>
     <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
      Academics
     </h2>
     <p className="mt-1 max-w-[60ch] text-[13px] leading-6 text-ink-secondary">
      Class routines, off-day updates, lecture notes, and past exam questions
      in one place for your batch.
     </p>
    </div>
    <Link href="/academics" className={cn(PORTAL_PRIMARY_BUTTON, "shrink-0")}>
     Open Academics →
    </Link>
   </section>

   {showAdminNoCohortNote ? (
    <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
     <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
      No batch selected for preview
     </h2>
     <p className="mt-1.5 max-w-[64ch] text-[13px] leading-6 text-ink-secondary">
      Your admin account does not have a batch assigned yet. You can still
      see notices, events, and study resources shared with everyone. To work
      on a batch routine, open the Class Routine manager in the admin panel.
     </p>
     <Link href="/admin/routines" className={cn(PORTAL_PRIMARY_BUTTON, "mt-4")}>
      Manage Batches &amp; Routines →
     </Link>
    </section>
   ) : null}

   <div className="grid gap-5 lg:grid-cols-2">
    <DailyDayCard
     day={today}
     title="Today's Classes"
     events={today.events}
     actions={
      <button
       type="button"
       onClick={() => void copyToday()}
       className={PORTAL_QUIET_BUTTON}
      >
       Copy Today&apos;s Classes
      </button>
     }
    />
    <DailyDayCard day={tomorrow} title="Tomorrow's Classes" />
   </div>

   <p>
    <Link
     href="/portal/routine?tab=generic"
     className="text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
    >
     View Official / Generic Routine (Reference Only)
    </Link>
   </p>

   <div className="grid gap-5 lg:grid-cols-12">
    <section className={cn(PORTAL_CARD, "p-5 sm:p-6 lg:col-span-5")}>
     <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
       Latest Notices
      </h2>
      <Link
       href="/portal/notices"
       className="text-xs font-semibold text-navy underline decoration-line-strong underline-offset-4 hover:decoration-navy"
      >
       View all
      </Link>
     </div>
     {data.announcements.length === 0 ? (
      <p className="mt-4 text-sm text-ink-muted">No active notices right now.</p>
     ) : (
      <ul className="mt-4 divide-y divide-hairline">
       {data.announcements.map((notice) => (
        <li key={notice.id} className="py-3.5 first:pt-0 last:pb-0">
         <div className="flex flex-wrap items-center gap-2">
          {notice.priority === "URGENT" ? (
           <PortalBadge label="Urgent" tone="bg-amber-50 text-amber-900" />
          ) : null}
          <span className="text-xs text-ink-muted">
           {ANNOUNCEMENT_SCOPE_LABEL[notice.scope] ?? "Club notice"}
           {notice.createdAt ? ` — ${formatDhakaDateShort(notice.createdAt)}` : ""}
          </span>
         </div>
         <h3 className="mt-1.5 font-display text-base font-semibold leading-snug tracking-[-0.01em] text-ink">
          <Link href={`/portal/notices#notice-${notice.id}`} className="hover:text-navy">
           {notice.title}
          </Link>
         </h3>
         <p className="mt-1 line-clamp-2 whitespace-pre-line text-[13px] leading-6 text-ink-secondary">
          {notice.body}
         </p>
        </li>
       ))}
      </ul>
     )}
    </section>

    <section className={cn(PORTAL_CARD, "p-5 sm:p-6 lg:col-span-4")}>
     <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
       Upcoming Club Events
      </h2>
      <Link
       href="/portal/notices"
       className="text-xs font-semibold text-navy underline decoration-line-strong underline-offset-4 hover:decoration-navy"
      >
       View all
      </Link>
     </div>
     {data.upcomingEvents.length === 0 ? (
      <p className="mt-4 text-sm text-ink-muted">
       No upcoming club events have been published yet.
      </p>
     ) : (
      <ul className="mt-4 divide-y divide-hairline">
       {data.upcomingEvents.map((event) => (
        <li key={event.id} className="py-3.5 first:pt-0 last:pb-0">
         <p className="text-xs tabular-nums text-ink-muted">
          {formatDhakaRange(event.startAt, event.endAt)}
         </p>
         <h3 className="mt-1 font-display text-base font-semibold leading-snug tracking-[-0.01em] text-ink">
          <Link href={`/events/${event.slug}`} className="hover:text-navy">
           {event.title}
          </Link>
         </h3>
         {event.venue.trim() ? (
          <p className="mt-0.5 text-xs text-ink-muted">{event.venue}</p>
         ) : null}
        </li>
       ))}
      </ul>
     )}
    </section>

    <section className={cn(PORTAL_CARD, "flex flex-col p-5 sm:p-6 lg:col-span-3")}>
     <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
      Notes &amp; Past Questions
     </h2>
     <p className="mt-2 text-[13px] leading-6 text-ink-secondary">
      {data.counts.resources === 0
       ? "No study resources have been shared for your batch or department yet."
       : `${data.counts.resources} study resource${data.counts.resources === 1 ? "" : "s"} available for your batch and department.`}
     </p>
     <p className="mt-2 text-xs text-ink-muted">
      {data.counts.activeNotices} active notice{data.counts.activeNotices === 1 ? "" : "s"} —{" "}
      {data.counts.upcomingEvents} upcoming event{data.counts.upcomingEvents === 1 ? "" : "s"}
     </p>
     <div className="mt-auto pt-5">
      <Link href="/portal/resources" className={cn(PORTAL_PRIMARY_BUTTON, "w-full")}>
       Open Notes &amp; Past Questions →
      </Link>
     </div>
    </section>
   </div>
  </div>
 );
}
