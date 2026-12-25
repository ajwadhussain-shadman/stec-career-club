"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CHROME } from "@/config/site";
import { ApiRequestError, api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaRange } from "@/lib/dhakaTime";
import { useNow } from "@/lib/useNow";
import type {
 EventItem,
 LightboxItem,
 SiteContent,
} from "@/types/cms";
import { Countdown } from "./Countdown";
import { Footer } from "./Footer";
import { Lightbox } from "./Lightbox";
import { Navbar } from "./Navbar";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

const SECTION_PAD = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const MICRO_LABEL = "text-xs font-medium text-ink-muted";

function formatCategory(value: string): string {
 const trimmed = value.trim();
 if (!trimmed) return "";
 return trimmed
  .replace(/_/g, " ")
  .toLowerCase()
  .replace(/^./, (char) => char.toUpperCase());
}
const PRIMARY_BUTTON =
 "group inline-flex w-full items-center justify-center gap-2.5 rounded-lg bg-navy px-6 py-3 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const SECONDARY_BUTTON =
 "inline-flex w-full items-center justify-center gap-2 rounded-lg border border-line-strong bg-canvas px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

export function EventDetail({ slug }: { slug: string }) {
 const [event, setEvent] = useState<EventItem | null>(null);
 const [settings, setSettings] = useState<SiteContent | null>(null);
 const [state, setState] = useState<"loading" | "ready" | "notFound" | "error">(
  "loading",
 );
 const [error, setError] = useState<string | null>(null);
 const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
 const now = useNow(30_000) ?? 0;

 const fetchEvent = useCallback(async () => {
  try {
   const [eventResponse, settingsResponse] = await Promise.all([
    api.get<{ event: EventItem }>(
     `/public/events/${encodeURIComponent(slug)}`,
    ),
    api.get<SiteContent>("/public/site-content").catch(() => null),
   ]);
   return {
    kind: "ready" as const,
    event: eventResponse.event,
    settings: settingsResponse,
   };
  } catch (cause) {
   if (cause instanceof ApiRequestError && cause.status === 404) {
    // Public detail hides STUDENTS_ONLY events. Approved students can open
    // the same page through the portal event detail endpoint instead.
    try {
     const [portalEvent, settingsResponse] = await Promise.all([
      api.get<{ event: EventItem }>(
       `/portal/events/${encodeURIComponent(slug)}`,
      ),
      api.get<SiteContent>("/public/site-content").catch(() => null),
     ]);
     return {
      kind: "ready" as const,
      event: portalEvent.event,
      settings: settingsResponse,
     };
    } catch (portalCause) {
     if (
      portalCause instanceof ApiRequestError &&
      (portalCause.status === 401 ||
       portalCause.status === 403 ||
       portalCause.status === 404)
     ) {
      return { kind: "notFound" as const };
     }
     return { kind: "error" as const, message: errorMessage(portalCause) };
    }
   }
   return { kind: "error" as const, message: errorMessage(cause) };
  }
 }, [slug]);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await fetchEvent();
   if (!active) return;
   if (result.kind === "ready") {
    setEvent(result.event);
    if (result.settings) setSettings(result.settings);
    setState("ready");
   } else if (result.kind === "notFound") {
    setState("notFound");
   } else {
    setError(result.message);
    setState("error");
   }
  })();
  return () => {
   active = false;
  };
 }, [fetchEvent]);

 const retry = useCallback(async () => {
  setState("loading");
  setError(null);
  const result = await fetchEvent();
  if (result.kind === "ready") {
   setEvent(result.event);
   if (result.settings) setSettings(result.settings);
   setState("ready");
  } else if (result.kind === "notFound") {
   setState("notFound");
  } else {
   setError(result.message);
   setState("error");
  }
 }, [fetchEvent]);

 const lightboxItems = useMemo<LightboxItem[]>(() => {
  if (!event) return [];
  return event.gallery.map((item, index) => {
   const fallback = `Gallery photo ${String(index + 1).padStart(2, "0")}`;
   return {
    id: item.id,
    src: item.urls.banner,
    title: item.caption.trim() || fallback,
    caption: "",
    alt: item.altText.trim() || item.caption.trim() || fallback,
   };
  });
 }, [event]);

 const start = event ? new Date(event.startAt).getTime() : 0;
 const end = event?.endAt ? new Date(event.endAt).getTime() : null;
 const isUpcoming = event ? (end ?? start) >= now : false;
 const isOngoing = event ? start <= now && end !== null && end >= now : false;
 const registrationClosed = event?.registrationDeadline
  ? new Date(event.registrationDeadline).getTime() < now
  : false;

 return (
  <div className="flex min-h-screen flex-col bg-canvas">
   <Navbar />

   {state === "loading" ? (
    <main className="flex-1">
     <div className={cn(SECTION_PAD, "animate-pulse py-12 lg:py-16")}>
      <div className="h-3 w-28 bg-surface" />
      <div className="mt-6 h-12 w-full max-w-2xl bg-surface" />
      <div className="mt-4 h-4 w-full max-w-xl bg-surface" />
      <div className="mt-8 aspect-[16/9] w-full bg-surface" />
     </div>
    </main>
   ) : state === "notFound" ? (
    <main className="flex flex-1 items-center justify-center px-5 py-24 sm:px-8">
     <div className="w-full max-w-lg border border-hairline bg-canvas p-8 sm:p-10">
      <p className="text-xs font-medium text-ink-muted">Career Club STEC</p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">
       Event not found
      </h1>
      <p className="mt-3 text-sm leading-6 text-ink-secondary">
       This event or programme may have been moved, unpublished or removed.
      </p>
      <Link href="/events" className={cn(SECONDARY_BUTTON, "mt-6 w-auto")}>
       ← Back to events
      </Link>
     </div>
    </main>
   ) : state === "error" || !event ? (
    <main className="flex flex-1 items-center justify-center px-5 py-24 sm:px-8">
     <div className="w-full max-w-lg border border-hairline bg-canvas p-8 sm:p-10">
      <p className="text-xs font-medium text-ink-muted">Career Club STEC</p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">
       Could not load this event
      </h1>
      <p className="mt-3 text-sm leading-6 text-ink-secondary">{error}</p>
      <button
       type="button"
       onClick={() => void retry()}
       className={cn(PRIMARY_BUTTON, "mt-6 w-auto")}
      >
       Try again
       <span aria-hidden>→</span>
      </button>
     </div>
    </main>
   ) : (
    <main className="flex-1">
     <section className="border-b border-hairline bg-canvas-alt">
      <div className={cn(SECTION_PAD, "py-10 lg:py-14")}>
       <Link
        href="/events"
        className="inline-flex items-center gap-2 text-[13px] font-medium text-ink-secondary transition-colors hover:text-ink"
       >
        <span aria-hidden>←</span> Back to all events
       </Link>

       <p className="mt-7 text-sm font-medium text-ink-muted">
        {event.type === "program" ? "Programme" : "Event"}
        {event.category.trim() ? ` — ${formatCategory(event.category)}` : ""}
        {" — "}
        {isOngoing ? "Happening now" : isUpcoming ? "Upcoming" : "Past"}
        {event.featuredBadge.trim() ? ` — ${event.featuredBadge.trim()}` : ""}
       </p>

       <h1 className="mt-4 max-w-[22ch] text-balance font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl lg:text-6xl">
        {event.title}
       </h1>

       {event.shortSummary.trim() ? (
        <p className="mt-5 max-w-[62ch] text-[15px] leading-7 text-ink-secondary sm:text-base sm:leading-8">
         {event.shortSummary}
        </p>
       ) : null}

       <div className="mt-8 overflow-hidden rounded-2xl border border-hairline bg-surface">
        {event.coverImage ? (
         <div className="relative aspect-[16/9] w-full">
          <Image
           src={event.coverImage.urls.banner}
           alt={event.coverImage.altText || event.title}
           fill
           unoptimized
           priority
           sizes="(min-width: 1152px) 1088px, 100vw"
           className="object-cover"
          />
         </div>
        ) : (
         <PhotoPlaceholder
          label={CHROME.posterFrame}
          bordered={false}
          className="aspect-[16/9] w-full"
         />
        )}
       </div>

       <dl className="mt-6 grid gap-5 border-t border-hairline pt-6 sm:grid-cols-3">
        <div>
         <dt className={MICRO_LABEL}>Date &amp; time (Asia/Dhaka)</dt>
         <dd className="mt-1.5 text-sm tabular-nums text-ink">
          {formatDhakaRange(event.startAt, event.endAt)}
         </dd>
        </div>
        {event.venue.trim() ? (
         <div>
          <dt className={MICRO_LABEL}>Venue</dt>
          <dd className="mt-1.5 text-sm text-ink">{event.venue}</dd>
         </div>
        ) : null}
        {event.registrationDeadline ? (
         <div>
          <dt className={MICRO_LABEL}>Registration deadline</dt>
          <dd className="mt-1.5 text-sm tabular-nums text-ink">
           {formatDhakaRange(event.registrationDeadline)}
          </dd>
         </div>
        ) : null}
       </dl>
      </div>
     </section>

     <section className={cn(SECTION_PAD, "py-12 lg:py-16")}>
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
       <div className="lg:col-span-8">
        <p className="text-sm font-medium text-navy">Details</p>

        {event.description.trim() ? (
         <div className="mt-5 max-w-[68ch] whitespace-pre-line text-[15px] leading-8 text-ink-secondary sm:text-base">
          {event.description}
         </div>
        ) : (
         <p className="mt-5 max-w-[56ch] text-[15px] leading-7 text-ink-muted">
          Full details for this {event.type === "program" ? "programme" : "event"} will be
          published soon.
         </p>
        )}

        {event.gallery.length > 0 ? (
         <div className="mt-12 border-t border-hairline pt-8">
          <div className="flex items-end justify-between gap-4">
           <p className="text-sm font-medium text-navy">
            
            Gallery
           </p>
           <p className="text-sm text-ink-muted tabular-nums">
            {event.gallery.length} photos
           </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
           {event.gallery.map((item, index) => (
            <button
             key={item.id}
             type="button"
             onClick={() => setLightboxIndex(index)}
             className="group relative aspect-square overflow-hidden rounded-xl border border-hairline bg-surface text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
            >
             <Image
              src={item.urls.card}
              alt={
               item.altText ||
               item.caption ||
               `${event.title} gallery photo ${index + 1}`
              }
              fill
              unoptimized
              sizes="(min-width: 640px) 30vw, 50vw"
              className="object-cover"
             />
             {item.caption.trim() ? (
              <>
               <span
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/0 to-transparent"
               />
               <span className="absolute inset-x-0 bottom-0 line-clamp-2 p-3 text-xs font-medium leading-5 text-canvas">
                {item.caption}
               </span>
              </>
             ) : null}
            </button>
           ))}
          </div>
         </div>
        ) : null}
       </div>

       <aside className="h-fit rounded-2xl border border-hairline bg-canvas-alt p-6 lg:sticky lg:top-24 lg:col-span-4">
        <p className="text-sm font-medium text-ink-muted">At a glance</p>

        <dl className="mt-5 space-y-4 text-sm">
         <div>
          <dt className={MICRO_LABEL}>When</dt>
          <dd className="mt-1 tabular-nums text-ink">
           {formatDhakaRange(event.startAt, event.endAt)}
          </dd>
         </div>
         {event.venue.trim() ? (
          <div>
           <dt className={MICRO_LABEL}>Where</dt>
           <dd className="mt-1 text-ink">{event.venue}</dd>
          </div>
         ) : null}
         <div>
          <dt className={MICRO_LABEL}>Format</dt>
          <dd className="mt-1 text-ink">
           {event.type === "program" ? "Programme" : "Event"}
           {event.category.trim() ? ` — ${formatCategory(event.category)}` : ""}
          </dd>
         </div>
         {event.registrationDeadline ? (
          <div>
           <dt className={MICRO_LABEL}>Register by</dt>
           <dd className="mt-1 tabular-nums text-ink">
            {formatDhakaRange(event.registrationDeadline)}
           </dd>
          </div>
         ) : null}
        </dl>

        {start > now ? (
         <div className="mt-6 border-t border-hairline pt-5">
          <p className={cn(MICRO_LABEL, "mb-2")}>Countdown to start</p>
          <Countdown targetIso={event.startAt} />
         </div>
        ) : null}

        <div className="mt-6 flex flex-col gap-2.5 border-t border-hairline pt-5">
         {event.registrationUrl && !registrationClosed ? (
          <a
           href={event.registrationUrl}
           target="_blank"
           rel="noopener noreferrer"
           className={PRIMARY_BUTTON}
          >
           Register
           <span aria-hidden>↗</span>
          </a>
         ) : null}
         {event.registrationUrl && registrationClosed ? (
          <p className="text-xs text-ink-muted">Registration is closed.</p>
         ) : null}
         <Link href="/events" className={SECONDARY_BUTTON}>
          ← All events &amp; programmes
         </Link>
        </div>
       </aside>
      </div>
     </section>
    </main>
   )}

   <Footer settings={settings} />

   {lightboxIndex !== null && lightboxItems.length > 0 ? (
    <Lightbox
     items={lightboxItems}
     index={lightboxIndex}
     onClose={() => setLightboxIndex(null)}
     onIndexChange={setLightboxIndex}
    />
   ) : null}
  </div>
 );
}
