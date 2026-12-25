"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DailyClassList } from "@/components/portal/DailyClassList";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaRange, formatDhakaStamp } from "@/lib/dhakaTime";
import { crApiPath, crCohortLine } from "@/lib/cr";
import {
 SCHEDULE_STATUS_LABEL,
 SCHEDULE_STATUS_TONE,
 formatPortalDayLong,
} from "@/lib/routine";
import { formatPortalTime } from "@/lib/portal";
import type { CrOverview } from "@/types/cr";
import type { DailyDay } from "@/types/routine";
import {
 PORTAL_CARD,
 PORTAL_PRIMARY_BUTTON,
 PORTAL_SECONDARY_BUTTON,
 PortalBadge,
 PortalError,
 PortalLoading,
} from "@/components/portal/PortalUi";

function countCard(label: string, value: string, detail: string) {
 return (
  <div className="border border-hairline bg-canvas p-4">
   <p className="text-[13px] font-medium text-ink-secondary">{label}</p>
   <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-[-0.025em] text-ink">
    {value}
   </p>
   <p className="mt-1 text-xs leading-5 text-ink-muted">{detail}</p>
  </div>
 );
}

function DailySummaryBlock({
 day,
 emptyText,
}: {
 day: DailyDay;
 emptyText: string;
}) {
 const role = day.updatedByRole === "ADMIN" ? "Admin" : "CR";
 const name = day.updatedByName.trim();
 if (day.status === "OFF_DAY") {
  return (
   <div className="mt-4 rounded-lg bg-claret/10 px-4 py-3.5">
    <p className="font-medium text-claret">No Classes / Off Day</p>
    <p className="mt-1 text-sm leading-6 text-claret/90">
     {day.offDayReason.trim() || "No classes are scheduled for this day."}
    </p>
   </div>
  );
 }
 if (day.status === "NOT_CONFIRMED") {
  return (
   <div className="mt-4 rounded-lg border border-dashed border-line-strong bg-canvas-alt px-4 py-3.5 text-[13px] leading-6 text-ink-secondary">
    {emptyText}
   </div>
  );
 }
 return (
  <div className="mt-4">
   <DailyClassList classes={day.classes} />
   {day.generalNote.trim() ? (
    <p className="mt-3 rounded-lg bg-surface px-3.5 py-2.5 text-[13px] leading-6 text-ink-secondary">
     Note from CR: {day.generalNote.trim()}
    </p>
   ) : null}
   {day.publishedAt ? (
    <p className="mt-2 text-xs text-ink-muted">
     Confirmed by {role}
     {name ? ` (${name})` : ""} — {formatDhakaStamp(day.publishedAt)}
    </p>
   ) : null}
  </div>
 );
}

export function CrOverviewPage() {
 const [data, setData] = useState<CrOverview | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const fetchOverview = useCallback(async () => {
  try {
   const response = await api.get<CrOverview>(crApiPath("/cr/overview"));
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null as CrOverview | null, error: errorMessage(cause) };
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

 if (loading) return <PortalLoading label="Loading the CR overview" />;
 if (error || !data) {
  return <PortalError message={error ?? "We couldn't load the CR overview."} onRetry={() => void retry()} />;
 }

 const { cohort, today, tomorrow, counts } = data;
 const hasTodayEvents = today.events.length > 0;
 const roleLine = data.actor.role === "ADMIN" ? "Club Admin preview" : "Class Representative";
 const evening = today.time >= "18:00";
 const routineHref = crApiPath(`/cr/routine?date=${encodeURIComponent(tomorrow.date)}`);

 return (
  <div className="space-y-5">
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div>
     <p className="text-sm font-medium text-ink-muted">{roleLine}</p>
     <h1 className="mt-1.5 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink">
      {crCohortLine(cohort)}
     </h1>
     <p className="mt-1.5 max-w-[68ch] text-[13px] leading-6 text-ink-secondary">
      Here is what is happening in your batch today, with quick links to
      manage the routine, students, study links, notices, and event ideas.
     </p>
    </div>
    <Link href={routineHref} className={PORTAL_PRIMARY_BUTTON}>
     {tomorrow.status === "NOT_CONFIRMED"
      ? "Confirm Tomorrow's Classes →"
      : "Review Tomorrow's Classes →"}
    </Link>
   </div>

   {counts.pendingStudents > 0 ? (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-navy/20 bg-surface px-4 py-3.5">
     <div>
      <p className="text-sm font-semibold text-ink">
       {counts.pendingStudents} new student{counts.pendingStudents === 1 ? "" : "s"} waiting for your approval
      </p>
      <p className="mt-0.5 text-xs leading-5 text-ink-secondary">
       Approve them from My Batch Students so they can open the Student Portal.
      </p>
     </div>
     <Link
      href={crApiPath("/cr/students?status=PENDING")}
      className={PORTAL_PRIMARY_BUTTON}
     >
      Review Students
     </Link>
    </div>
   ) : null}

   <section className={cn(PORTAL_CARD, "p-5 sm:p-6 lg:p-7")}>
    <div className="grid gap-6 lg:grid-cols-2">
     <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
       <div>
        <p className="text-sm font-medium text-ink-muted">Today</p>
        <h2 className="mt-1 font-display text-2xl font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
         {formatPortalDayLong(today.date)}
        </h2>
        <p className="mt-1 text-xs tabular-nums text-ink-muted">
         Current time in Dhaka: {formatPortalTime(today.time)}
        </p>
       </div>
       <PortalBadge
        label={SCHEDULE_STATUS_LABEL[today.status]}
        tone={SCHEDULE_STATUS_TONE[today.status]}
       />
      </div>
      <DailySummaryBlock
       day={today}
       emptyText="Today's classes were not confirmed yet. Use Confirm Classes to post them."
      />
      {hasTodayEvents ? (
       <div className="mt-4 border-t border-hairline pt-3">
        <p className="text-[13px] font-medium text-ink-secondary">
         Campus events today
        </p>
        <ul className="mt-2 space-y-2 text-sm">
         {today.events.map((event) => (
          <li
           key={event.id}
           className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
          >
           <Link
            href={`/events/${event.slug}`}
            className="font-medium text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
           >
            {event.title}
           </Link>
           <span className="text-xs tabular-nums text-ink-muted">
            {formatDhakaRange(event.startAt, event.endAt)}
            {event.venue.trim() ? ` — ${event.venue}` : ""}
           </span>
          </li>
         ))}
        </ul>
       </div>
      ) : null}
     </div>

     <div className="border-t border-hairline pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
       <div>
        <p className="text-sm font-medium text-ink-muted">Tomorrow</p>
        <h2 className="mt-1 font-display text-2xl font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
         {formatPortalDayLong(tomorrow.date)}
        </h2>
       </div>
       <PortalBadge
        label={SCHEDULE_STATUS_LABEL[tomorrow.status]}
        tone={SCHEDULE_STATUS_TONE[tomorrow.status]}
       />
      </div>

      {tomorrow.status === "NOT_CONFIRMED" && evening ? (
       <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] leading-6 text-amber-900">
        It is evening in Dhaka. Confirm tomorrow&apos;s classes now so students
        see the real schedule tonight.
       </p>
      ) : null}

      <DailySummaryBlock
       day={tomorrow}
       emptyText="Not confirmed yet. Confirm tomorrow's classes tonight so students see the real schedule before they sleep."
      />

      <div className="mt-4 flex flex-wrap gap-2">
       <Link href={routineHref} className={PORTAL_PRIMARY_BUTTON}>
        {tomorrow.status === "NOT_CONFIRMED"
         ? "Confirm Tomorrow's Classes"
         : "Review Tomorrow's Classes"}
       </Link>
       <Link href={crApiPath("/cr/routine")} className={PORTAL_SECONDARY_BUTTON}>
        Open Class Routine
       </Link>
      </div>
     </div>
    </div>
   </section>

   <section aria-label="Batch counts" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
    {countCard(
     "Waiting Sign-Ups",
     String(counts.pendingStudents),
     counts.pendingStudents === 0
      ? "No students are waiting for approval."
      : "Students in your batch waiting for approval.",
    )}
    {countCard(
     "Approved Students",
     String(counts.approvedStudents),
     "Students in your batch whose accounts are approved.",
    )}
    {countCard(
     "Links Needing a Fix",
     String(counts.needsFixLinks),
     counts.needsFixLinks === 0
      ? "Every batch study link looks fine."
      : "Study links reported by students that need a new link.",
    )}
    {countCard(
     "Active Batch Notices",
     String(counts.activeNotices),
     "Notices that are currently visible to your batch.",
    )}
    <div className="border border-hairline bg-canvas p-4">
     <p className="text-[13px] font-medium text-ink-secondary">Event Ideas</p>
     <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-[-0.025em] text-ink">
      {counts.eventIdeasWaiting}
     </p>
     <p className="mt-1 text-xs leading-5 text-ink-muted">
      Waiting for Admin review — {counts.eventIdeasApproved} approved &amp; live.
     </p>
    </div>
   </section>

   <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
    <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
     Quick Actions
    </h2>
    <p className="mt-1 text-[13px] leading-6 text-ink-secondary">
     Jump straight to the tool you need for your batch.
    </p>
    <div className="mt-4 flex flex-wrap gap-2.5">
     <Link href={routineHref} className={PORTAL_PRIMARY_BUTTON}>
      Confirm Tomorrow&apos;s Classes
     </Link>
     <Link href={crApiPath("/cr/students")} className={PORTAL_SECONDARY_BUTTON}>
      Review Students
     </Link>
     <Link href={crApiPath("/cr/resources")} className={PORTAL_SECONDARY_BUTTON}>
      Notes &amp; Questions
     </Link>
     <Link href={crApiPath("/cr/announcements")} className={PORTAL_SECONDARY_BUTTON}>
      Post Batch Notice
     </Link>
     <Link href={crApiPath("/cr/events")} className={PORTAL_SECONDARY_BUTTON}>
      Submit Event Idea
     </Link>
    </div>
   </section>
  </div>
 );
}
