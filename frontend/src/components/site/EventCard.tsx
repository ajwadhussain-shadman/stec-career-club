"use client";

import Image from "next/image";
import Link from "next/link";
import { CHROME } from "@/config/site";
import { formatDhakaDate, isEventUpcoming } from "@/lib/dhakaTime";
import { useNow } from "@/lib/useNow";
import type { EventItem } from "@/types/cms";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

function formatCategory(value: string): string {
 const trimmed = value.trim();
 if (!trimmed) return "";
 return trimmed
  .replace(/_/g, " ")
  .toLowerCase()
  .replace(/^./, (char) => char.toUpperCase());
}

export function EventCard({ event }: { event: EventItem }) {
 const now = useNow(60_000);
 const typeLabel = event.type === "program" ? "Programme" : "Event";
 const upcoming = now === null ? true : isEventUpcoming(event, now);
 const dateLabel = formatDhakaDate(event.startAt);
 const categoryLabel = formatCategory(event.category) || typeLabel;

 return (
  <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas transition-colors duration-300 hover:border-navy/35">
   <Link
    href={`/events/${event.slug}`}
    className="flex h-full flex-col focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy"
   >
    <div className="relative aspect-[16/10] overflow-hidden border-b border-hairline bg-surface">
     {event.coverImage ? (
      <Image
       src={event.coverImage.urls.card}
       alt={event.coverImage.altText || event.title}
       fill
       unoptimized
       sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
       className="object-cover contrast-[1.02]"
      />
     ) : (
      <PhotoPlaceholder
       label={CHROME.posterFrame}
       bordered={false}
       className="absolute inset-0"
      />
     )}
    </div>

    <div className="flex flex-1 flex-col p-6">
     <p className="text-xs font-medium text-ink-muted">
      {categoryLabel} — {dateLabel}
      {upcoming ? "" : " — Past"}
     </p>

     <h3 className="mt-2.5 font-display text-xl font-semibold leading-[1.18] tracking-[-0.02em] text-ink sm:text-[1.35rem]">
      {event.title}
     </h3>

     {event.shortSummary.trim() ? (
      <p className="mt-3 line-clamp-3 text-sm leading-6 text-ink-muted">
       {event.shortSummary}
      </p>
     ) : null}

     <div className="mt-auto flex items-center justify-between gap-3 border-t border-hairline pt-5">
      <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-navy">
       View details
       <span
        aria-hidden
        className="inline-block transition-transform duration-200 group-hover:translate-x-1"
       >
        →
       </span>
      </span>
      {event.venue.trim() ? (
       <span className="max-w-[48%] truncate text-xs text-ink-muted">
        {event.venue}
       </span>
      ) : null}
     </div>
    </div>
   </Link>
  </article>
 );
}
