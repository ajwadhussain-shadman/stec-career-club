"use client";

import Image from "next/image";
import Link from "next/link";
import { CHROME } from "@/config/site";
import { formatDhakaRange } from "@/lib/dhakaTime";
import { useNow } from "@/lib/useNow";
import type { EventItem } from "@/types/cms";
import { AdminInlineLink } from "./AdminInlineLink";
import { Countdown } from "./Countdown";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

function formatCategory(value: string): string {
 const trimmed = value.trim();
 if (!trimmed) return "";
 return trimmed
  .replace(/_/g, " ")
  .toLowerCase()
  .replace(/^./, (char) => char.toUpperCase());
}

/**
 * High-contrast navy spotlight for the Admin's highlighted event
 * (isFeaturedOnHome) or nearest upcoming event server-side. Falls back to a
 * Founding Season recruitment card when no events are published yet.
 */
export function SpotlightSection({ event }: { event: EventItem | null }) {
 const now = useNow(60_000);

 if (!event) {
  return (
   <section
    id="spotlight"
    className="scroll-mt-24 border-b border-hairline bg-canvas-alt"
   >
    <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
     <div className="grid overflow-hidden rounded-3xl bg-navy text-canvas lg:grid-cols-12">
      <div className="flex flex-col p-8 sm:p-10 lg:col-span-7 lg:p-12">
       <p className="text-sm font-medium text-canvas/70">Founding Chapter</p>
       <h2 className="mt-4 max-w-[18ch] text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-4xl lg:text-[2.75rem]">
        The first chapter is open. Help us build it.
       </h2>
       <p className="mt-5 max-w-[50ch] text-[15px] leading-7 text-canvas/80">
        No spotlight event has been picked yet. Join the founding team,
        or send us a workshop, factory visit or career clinic idea for
        the first season.
       </p>

       <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link
         href="/join"
         className="group inline-flex items-center justify-center gap-2.5 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-navy transition-colors hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
         Join the Club
         <span
          aria-hidden
          className="transition-transform duration-200 group-hover:translate-x-1"
         >
          →
         </span>
        </Link>
        <a
         href="#contact"
         className="inline-flex items-center justify-center gap-2 rounded-lg border border-canvas/30 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-canvas/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
         Contact the Club
        </a>
       </div>
       <div className="mt-6">
        <AdminInlineLink
         tone="dark"
         label="Admin: pick a featured event"
        />
       </div>
      </div>

      <div className="flex flex-col justify-center gap-0 bg-surface p-8 text-ink sm:p-10 lg:col-span-5 lg:p-12">
       <p className="text-sm font-medium text-ink-muted">
        By the numbers
       </p>
       <dl className="mt-6 divide-y divide-hairline border-y border-hairline">
        <div className="flex items-baseline justify-between gap-4 py-5">
         <dt className="text-sm text-ink-muted">Established</dt>
         <dd className="font-display text-3xl font-semibold tabular-nums tracking-[-0.03em] text-navy">
          2025
         </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-5">
         <dt className="text-sm text-ink-muted">Departments</dt>
         <dd className="font-display text-3xl font-semibold tabular-nums tracking-[-0.03em] text-navy">
          04
         </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-5">
         <dt className="text-sm text-ink-muted">Affiliation</dt>
         <dd className="font-display text-2xl font-semibold tracking-[-0.02em] text-navy">
          BUTEX
         </dd>
        </div>
       </dl>
       <p className="mt-5 text-xs leading-5 text-ink-muted">
        Sylhet Textile Engineering College — A founding chapter built
        for the students of today.
       </p>
      </div>
     </div>
    </div>
   </section>
  );
 }

 const reference = now ?? 0;
 const start = new Date(event.startAt).getTime();
 const end = event.endAt ? new Date(event.endAt).getTime() : null;
 const isUpcoming = start > reference;
 const isOngoing = start <= reference && end !== null && end >= reference;
 const showCountdown = isUpcoming && reference > 0;
 const registrationClosed = event.registrationDeadline
  ? new Date(event.registrationDeadline).getTime() < reference
  : false;
 const typeLabel = event.type === "program" ? "Programme" : "Event";
 const badgeText =
  event.featuredBadge.trim() ||
  (isOngoing ? "Happening Now" : isUpcoming ? "Upcoming" : "Spotlight");

 return (
  <section
   id="spotlight"
   className="scroll-mt-24 border-b border-hairline bg-canvas-alt"
  >
   <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
    <article className="grid overflow-hidden rounded-3xl bg-navy text-canvas lg:grid-cols-12">
     <Link
      href={`/events/${event.slug}`}
      className="group relative block min-h-[260px] overflow-hidden bg-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white sm:min-h-[340px] lg:col-span-6 lg:min-h-[500px]"
      tabIndex={-1}
      aria-hidden
     >
      {event.coverImage ? (
       <Image
        src={event.coverImage.urls.card}
        alt=""
        fill
        unoptimized
        sizes="(min-width: 1024px) 600px, 100vw"
        className="object-cover contrast-[1.03]"
       />
      ) : (
       <PhotoPlaceholder
        label={CHROME.posterFrame}
        bordered={false}
        className="absolute inset-0"
       />
      )}
      <span
       aria-hidden
       className="absolute inset-0 bg-gradient-to-t from-ink/35 via-transparent to-transparent"
      />
     </Link>

     <div className="flex flex-col p-7 sm:p-10 lg:col-span-6 lg:p-12">
      <span className="rounded-sm bg-bronze/20 px-2.5 py-1 text-xs font-medium text-bronze-light">
              {badgeText}
      </span>

      <p className="mt-2 text-xs text-canvas/60">
        {typeLabel}
        {event.category.trim() ? ` — ${formatCategory(event.category)}` : ""}
       </p>

       <h2 className="mt-4 max-w-[18ch] text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-4xl lg:text-[2.65rem]">
       <Link
        href={`/events/${event.slug}`}
        className="transition-colors hover:text-bronze-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
       >
        {event.title}
       </Link>
      </h2>

      <dl className="mt-7 grid gap-5 border-y border-canvas/15 py-5 sm:grid-cols-2 lg:grid-cols-1">
       <div>
        <dt className="text-xs font-medium text-canvas/60">
         Date &amp; time
        </dt>
        <dd className="mt-1.5 text-sm tabular-nums leading-6 text-white">
         {formatDhakaRange(event.startAt, event.endAt)}
        </dd>
       </div>
       {event.venue.trim() ? (
        <div>
         <dt className="text-xs font-medium text-canvas/60">
          Venue
         </dt>
         <dd className="mt-1.5 text-sm leading-6 text-white">
          {event.venue}
         </dd>
        </div>
       ) : null}
      </dl>

      {event.shortSummary.trim() ? (
       <p className="mt-5 max-w-[52ch] text-[15px] leading-7 text-canvas/80">
        {event.shortSummary}
       </p>
      ) : null}

      {showCountdown ? (
       <div className="mt-6">
        <p className="mb-2 text-xs font-medium text-canvas/60">
         Countdown to start
        </p>
        <Countdown
         targetIso={event.startAt}
         tone="dark"
         className="max-w-sm"
        />
       </div>
      ) : null}

      {isOngoing ? (
       <p className="mt-5 text-sm font-medium text-bronze-light">
        Happening now
       </p>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
       <Link
        href={`/events/${event.slug}`}
        className="group inline-flex items-center justify-center gap-2.5 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-navy transition-colors hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
       >
        View Details
        <span
         aria-hidden
         className="transition-transform duration-200 group-hover:translate-x-1"
        >
         →
        </span>
       </Link>

       {event.registrationUrl && !registrationClosed ? (
        <a
         href={event.registrationUrl}
         target="_blank"
         rel="noopener noreferrer"
         className="inline-flex items-center justify-center gap-2 rounded-lg border border-canvas/30 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-canvas/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
         Register
         <span aria-hidden>↗</span>
        </a>
       ) : null}

       {event.registrationUrl && registrationClosed ? (
        <span className="text-xs text-canvas/60">
         Registration closed
        </span>
       ) : null}
      </div>
     </div>
    </article>
   </div>
  </section>
 );
}
