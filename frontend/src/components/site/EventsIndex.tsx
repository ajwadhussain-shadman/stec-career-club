"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CHROME } from "@/config/site";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaRange } from "@/lib/dhakaTime";
import { formatEventCategory } from "@/lib/publicContent";
import type { EventItem, SiteContent } from "@/types/cms";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

const SECTION_PAD = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const FILTER_BUTTON =
  "rounded-lg border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

type TypeFilter = "all" | "event" | "program";
type WhenFilter = "upcoming" | "past";

const TYPE_OPTIONS: Array<{ value: TypeFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "event", label: "Events" },
  { value: "program", label: "Programmes" },
];

const WHEN_OPTIONS: Array<{ value: WhenFilter; label: string }> = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
];

function parseTypeFilter(value: string | null): TypeFilter {
  return value === "event" || value === "program" ? value : "all";
}

function parseWhenFilter(value: string | null): WhenFilter {
  return value === "past" ? "past" : "upcoming";
}

function syncFilterUrl(type: TypeFilter, when: WhenFilter) {
  const params = new URLSearchParams();
  if (type !== "all") params.set("type", type);
  if (when !== "upcoming") params.set("when", when);
  const query = params.toString();
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${query ? `?${query}` : ""}`,
  );
}

function EventMeta({ event }: { event: EventItem }) {
  const typeLabel = event.type === "program" ? "Programme" : "Event";
  const categoryLabel = formatEventCategory(event.category) || typeLabel;
  return (
    <p className="text-xs font-medium text-ink-muted">
      <span>{categoryLabel}</span>
      <span> — </span>
      <span className="tabular-nums">{formatDhakaRange(event.startAt, event.endAt)}</span>
      {event.venue.trim() ? (
        <>
          <span> — </span>
          <span>{event.venue}</span>
        </>
      ) : null}
    </p>
  );
}

function FeaturedEventCard({ event }: { event: EventItem }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-hairline bg-canvas transition-colors hover:border-navy/35">
      <Link
        href={`/events/${event.slug}`}
        className="group grid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy lg:grid-cols-12"
      >
        <div className="relative aspect-[16/10] overflow-hidden border-b border-hairline bg-surface lg:col-span-7 lg:border-b-0 lg:border-r">
          {event.coverImage ? (
            <Image
              src={event.coverImage.urls.card}
              alt={event.coverImage.altText || event.title}
              fill
              unoptimized
              priority
              sizes="(min-width: 1024px) 60vw, 100vw"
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
        <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-navy/20 bg-accent-soft px-2.5 py-1 text-xs font-medium text-navy">
              Featured
            </span>
            {event.featuredBadge.trim() ? (
              <span className="rounded-md border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary">
                {event.featuredBadge}
              </span>
            ) : null}
          </div>
          <h2 className="mt-4 font-display text-2xl font-semibold leading-[1.15] tracking-[-0.025em] text-ink sm:text-3xl">
            {event.title}
          </h2>
          <div className="mt-3">
            <EventMeta event={event} />
          </div>
          {event.shortSummary.trim() ? (
            <p className="mt-4 text-sm leading-6 text-ink-muted">
              {event.shortSummary}
            </p>
          ) : null}
          <span className="mt-6 inline-flex items-center gap-2 text-[13px] font-semibold text-navy">
            View details
            <span
              aria-hidden
              className="inline-block transition-transform duration-200 group-hover:translate-x-1"
            >
              →
            </span>
          </span>
        </div>
      </Link>
    </article>
  );
}

function EventGridCard({ event }: { event: EventItem }) {
  const categoryLabel =
    formatEventCategory(event.category) ||
    (event.type === "program" ? "Programme" : "Event");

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
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary">
              {categoryLabel}
            </span>
            {event.isFeaturedOnHome ? (
              <span className="rounded-md border border-navy/20 bg-accent-soft px-2.5 py-1 text-xs font-medium text-navy">
                Featured
              </span>
            ) : null}
          </div>

          <h3 className="mt-3 font-display text-xl font-semibold leading-[1.18] tracking-[-0.02em] text-ink sm:text-[1.35rem]">
            {event.title}
          </h3>

          <p className="mt-2 text-xs font-medium text-ink-muted">
            <span className="tabular-nums">
              {formatDhakaRange(event.startAt, event.endAt)}
            </span>
            {event.venue.trim() ? (
              <>
                <span> — </span>
                <span>{event.venue}</span>
              </>
            ) : null}
          </p>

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
            <span className="text-xs text-ink-muted">
              {event.type === "program" ? "Programme" : "Event"}
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

function EventsSkeleton() {
  return (
    <main className="flex-1">
      <section className="border-b border-hairline bg-canvas-alt">
        <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
          <div className="h-4 w-28 rounded bg-surface" />
          <div className="mt-4 h-11 w-full max-w-xl rounded-xl bg-surface" />
          <div className="mt-4 h-4 w-full max-w-2xl rounded bg-surface" />
        </div>
      </section>
      <section className={cn(SECTION_PAD, "py-10 lg:py-14")}>
        <div className="h-10 w-64 rounded-lg bg-surface" />
        <div className="mt-8 aspect-[16/10] w-full rounded-2xl bg-surface" />
      </section>
    </main>
  );
}

export function EventsIndex() {
  const [settings, setSettings] = useState<SiteContent | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [whenFilter, setWhenFilter] = useState<WhenFilter>("upcoming");

  const load = useCallback(async () => {
    return Promise.all([
      api.get<SiteContent>("/public/site-content").catch(() => null),
      api.get<{ items: EventItem[] }>("/public/events"),
    ]);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const params = new URLSearchParams(window.location.search);
      const urlType = parseTypeFilter(params.get("type"));
      const urlWhen = parseWhenFilter(params.get("when"));
      try {
        const [siteContent, response] = await load();
        if (!active) return;
        setSettings(siteContent);
        setEvents(response.items);
        setError(null);
      } catch (cause) {
        if (!active) return;
        setError(errorMessage(cause));
      } finally {
        if (active) {
          setTypeFilter(urlType);
          setWhenFilter(urlWhen);
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [load]);

  const retry = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [siteContent, response] = await load();
      setSettings(siteContent);
      setEvents(response.items);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, [load]);

  const changeFilters = (nextType: TypeFilter, nextWhen: WhenFilter) => {
    setTypeFilter(nextType);
    setWhenFilter(nextWhen);
    syncFilterUrl(nextType, nextWhen);
  };

  const filteredEvents = useMemo(() => {
    return events
      .filter((event) => {
        if (typeFilter !== "all" && event.type !== typeFilter) return false;
        const isPast = event.status === "past";
        return whenFilter === "past" ? isPast : !isPast;
      })
      .sort((a, b) =>
        whenFilter === "past"
          ? b.startAt.localeCompare(a.startAt)
          : a.startAt.localeCompare(b.startAt),
      );
  }, [events, typeFilter, whenFilter]);

  const featured = useMemo(
    () => filteredEvents.find((event) => event.isFeaturedOnHome) ?? null,
    [filteredEvents],
  );
  const restEvents = useMemo(
    () =>
      featured
        ? filteredEvents.filter((event) => event.id !== featured.id)
        : filteredEvents,
    [featured, filteredEvents],
  );

  const title = settings?.programmesTitle?.trim() || "Events & Programmes";
  const intro =
    settings?.programmesDescription?.trim() ||
    "Browse club events and programmes, or filter to see upcoming and past activities.";
  const hasFilters = typeFilter !== "all" || whenFilter !== "upcoming";

  return (
    <div className="flex min-h-screen flex-col bg-canvas-alt">
      <Navbar />
      {loading ? (
        <EventsSkeleton />
      ) : error ? (
        <main className="flex flex-1 items-center justify-center px-5 py-24 sm:px-8">
          <div className="w-full max-w-lg rounded-2xl border border-hairline bg-canvas p-8 sm:p-10">
            <p className="text-sm font-medium text-navy">Career Club STEC</p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-ink">
              Events could not load
            </h1>
            <p className="mt-3 text-sm leading-6 text-ink-muted">{error}</p>
            <button type="button" onClick={() => void retry()} className={cn(PRIMARY_BUTTON, "mt-6")}>
              Try again
              <span aria-hidden>→</span>
            </button>
          </div>
        </main>
      ) : (
        <main className="flex-1">
          <section className="border-b border-hairline bg-canvas-alt">
            <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
              <p className="text-sm font-medium text-ink-muted">Career Club STEC</p>
              <h1 className="mt-3 max-w-[20ch] text-balance font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl">
                {title}
              </h1>
              <p className="mt-5 max-w-[62ch] text-[15px] leading-7 text-ink-muted">
                {intro}
              </p>
            </div>
          </section>

          <section className={cn(SECTION_PAD, "py-10 lg:py-14")}>
            <div className="flex flex-col gap-5 border-b border-hairline pb-7 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                <div role="group" aria-label="Filter by type" className="flex flex-wrap items-center gap-2">
                  {TYPE_OPTIONS.map((option) => (
                    <button
                      key={`type-${option.value}`}
                      type="button"
                      aria-pressed={typeFilter === option.value}
                      onClick={() => changeFilters(option.value, whenFilter)}
                      className={cn(
                        FILTER_BUTTON,
                        typeFilter === option.value
                          ? "border-navy bg-navy text-canvas"
                          : "border-hairline bg-canvas text-ink-secondary hover:border-navy hover:text-navy",
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <div role="group" aria-label="Filter by date" className="flex flex-wrap items-center gap-2">
                  {WHEN_OPTIONS.map((option) => (
                    <button
                      key={`when-${option.value}`}
                      type="button"
                      aria-pressed={whenFilter === option.value}
                      onClick={() => changeFilters(typeFilter, option.value)}
                      className={cn(
                        FILTER_BUTTON,
                        whenFilter === option.value
                          ? "border-navy bg-navy text-canvas"
                          : "border-hairline bg-canvas text-ink-secondary hover:border-navy hover:text-navy",
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-sm text-ink-muted tabular-nums">
                {filteredEvents.length} {filteredEvents.length === 1 ? "item" : "items"}
              </p>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-line-strong bg-canvas px-6 py-12 text-center">
                <p className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
                  Nothing here yet
                </p>
                <p className="mx-auto mt-2 max-w-[48ch] text-sm leading-6 text-ink-muted">
                  {events.length === 0
                    ? "Published events and programmes will appear here once added in the admin panel."
                    : "No events or programmes match these filters right now."}
                </p>
                {events.length > 0 && hasFilters ? (
                  <button
                    type="button"
                    onClick={() => changeFilters("all", "upcoming")}
                    className="mt-4 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
                  >
                    Show all upcoming
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="mt-8 space-y-8">
                {featured ? <FeaturedEventCard event={featured} /> : null}
                {restEvents.length > 0 ? (
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {restEvents.map((event) => (
                      <EventGridCard key={event.id} event={event} />
                    ))}
                  </div>
                ) : null}
              </div>
            )}

            <p className="mt-10 text-xs text-ink-muted tabular-nums">
              Dates and times are shown in Bangladesh time (Asia/Dhaka).
            </p>
          </section>
        </main>
      )}
      <Footer settings={settings} />
    </div>
  );
}
