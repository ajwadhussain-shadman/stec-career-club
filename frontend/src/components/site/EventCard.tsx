"use client";

import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";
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

export function EventCard({
 event,
 className,
}: {
 event: EventItem;
 className?: string;
}) {
 const now = useNow(60_000);
 const typeLabel = event.type === "program" ? "Programme" : "Event";
 const upcoming = now === null ? true : isEventUpcoming(event, now);
 const dateLabel = formatDhakaDate(event.startAt);
 const categoryLabel = formatCategory(event.category) || typeLabel;

 return (
  <article
   className={cn(
    "group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas transition-colors duration-300 hover:border-navy/35",
    className,
   )}
  >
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
       label="Event photo coming soon"
       bordered={false}
       className="absolute inset-0"
      />
     )}
    </div>

    <div className="flex flex-1 flex-col p-3.5 sm:p-4">
     <p className="text-[11px] font-medium text-ink-muted">
      {categoryLabel} — {dateLabel}
      {upcoming ? "" : " — Past"}
     </p>

     <h3 className="mt-1.5 font-display text-[14px] font-semibold leading-[1.3] text-ink sm:text-[15px]">
      {event.title}
     </h3>

     {event.shortSummary.trim() ? (
      <p className="mt-2 line-clamp-2 text-[12.5px] leading-[1.5] text-ink-muted sm:text-[13px]">
       {event.shortSummary}
      </p>
     ) : null}

     <div className="mt-auto flex items-center justify-between gap-3 border-t border-hairline pt-3">
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-navy sm:text-[13px]">
       View details
       <span
        aria-hidden
        className="inline-block transition-transform duration-200 group-hover:translate-x-1"
       >
        →
       </span>
      </span>
      {event.venue.trim() ? (
       <span className="max-w-[48%] truncate text-[11px] text-ink-muted">
        {event.venue}
       </span>
      ) : null}
     </div>
    </div>
   </Link>
  </article>
 );
}
