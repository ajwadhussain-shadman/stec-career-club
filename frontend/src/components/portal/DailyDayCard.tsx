"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { formatDhakaStamp } from "@/lib/dhakaTime";
import {
 SCHEDULE_STATUS_LABEL,
 SCHEDULE_STATUS_TONE,
 formatPortalDayLong,
} from "@/lib/routine";
import { formatDhakaRange } from "@/lib/dhakaTime";
import type { EventItem } from "@/types/cms";
import type { DailyDay } from "@/types/routine";
import { DailyClassList } from "./DailyClassList";
import { PORTAL_CARD, PortalBadge } from "./PortalUi";

export function DailyDayCard({
 day,
 title,
 events = [],
 actions,
 className,
}: {
 day: DailyDay;
 title: string;
 events?: EventItem[];
 actions?: ReactNode;
 className?: string;
}) {
 const updatedRole = day.updatedByRole === "ADMIN" ? "Admin" : "CR";
 const updatedName = day.updatedByName.trim();
 const hasEvents = events.length > 0;

 return (
  <section className={cn(PORTAL_CARD, "flex flex-col p-5 sm:p-6", className)}>
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <p className="text-sm font-medium text-ink-muted">{title}</p>
     <h2 className="mt-1 font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-2xl">
      {formatPortalDayLong(day.date)}
     </h2>
    </div>
    <div className="flex flex-wrap items-center gap-2">
     <PortalBadge
      label={SCHEDULE_STATUS_LABEL[day.status] ?? "Not Confirmed Yet"}
      tone={SCHEDULE_STATUS_TONE[day.status] ?? "bg-surface text-ink-muted"}
     />
     {actions}
    </div>
   </div>

   {day.status === "CONFIRMED" ? (
    <div className="mt-5">
     <DailyClassList classes={day.classes} />
     {day.generalNote.trim() ? (
      <p className="mt-3 rounded-lg bg-surface px-3.5 py-2.5 text-[13px] leading-6 text-ink-secondary">
       Note from CR: {day.generalNote.trim()}
      </p>
     ) : null}
     {day.publishedAt ? (
      <p className="mt-3 text-xs text-ink-muted">
       Confirmed by {updatedRole}
       {updatedName ? ` (${updatedName})` : ""} — {formatDhakaStamp(day.publishedAt)}
      </p>
     ) : null}
    </div>
   ) : day.status === "OFF_DAY" ? (
    <div className="mt-5 rounded-lg bg-claret/10 px-4 py-4">
     <p className="font-medium text-claret">No Classes / Off Day</p>
     <p className="mt-1 text-sm leading-6 text-claret/90">
      {day.offDayReason.trim() || "No classes are scheduled for this day."}
     </p>
     {day.generalNote.trim() ? (
      <p className="mt-2 text-[13px] leading-6 text-claret/90">
       Note from CR: {day.generalNote.trim()}
      </p>
     ) : null}
    </div>
   ) : (
    <div className="mt-5 rounded-lg border border-dashed border-line-strong bg-canvas-alt px-4 py-4 text-[13px] leading-6 text-ink-secondary">
     Not confirmed yet — check back tonight once your CR posts the schedule.
    </div>
   )}

   {hasEvents ? (
    <div className="mt-5 border-t border-hairline pt-4">
     <p className="text-[13px] font-medium text-ink-secondary">
      Campus events today
     </p>
     <ul className="mt-2 space-y-2 text-sm">
      {events.map((event) => (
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
  </section>
 );
}
