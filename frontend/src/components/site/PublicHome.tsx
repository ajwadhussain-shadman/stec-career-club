"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CHROME } from "@/config/site";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import type {
 LightboxItem,
 MediaItem,
 PublicHomeData,
} from "@/types/cms";
import { AdminInlineLink } from "./AdminInlineLink";
import { EventCard } from "./EventCard";
import { ExecutiveShowcase } from "./ExecutiveShowcase";
import { Footer } from "./Footer";
import { HeroCarousel } from "./HeroCarousel";
import { Lightbox } from "./Lightbox";
import { Navbar } from "./Navbar";
import { PhotoPlaceholder } from "./PhotoPlaceholder";
import { Reveal } from "./Reveal";
import { SmartLink } from "./SmartLink";
import { SpotlightSection } from "./SpotlightSection";
import { DepartmentTopResults } from "./TopResultsPublicSection";

const SECTION_PAD = "mx-auto w-full max-w-6xl px-5 sm:px-8";

const NAVY_BUTTON =
 "group inline-flex items-center justify-center gap-2.5 rounded-lg bg-navy px-6 py-3 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const GHOST_BUTTON =
 "inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-canvas px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const WHITE_BUTTON =
 "group inline-flex items-center justify-center gap-2.5 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-navy transition-colors hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const DARK_GHOST_BUTTON =
 "inline-flex items-center justify-center gap-2 rounded-lg border border-canvas/30 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-canvas/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

const TYPE_FILTERS = [
 { value: "all", label: "All" },
 { value: "event", label: "Events" },
 { value: "program", label: "Programmes" },
] as const;

type TypeFilter = (typeof TYPE_FILTERS)[number]["value"];

const pad2 = (value: number) => String(value).padStart(2, "0");

function EventPlaceholderCard({ index }: { index: number }) {
 return (
  <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas">
   <PhotoPlaceholder
    label={CHROME.posterFrame}
    bordered={false}
    className="aspect-[16/10] w-full border-b border-hairline"
   />
   <div className="flex flex-1 flex-col p-6">
    <p className="text-xs font-medium text-ink-muted">
     {CHROME.emptyEvents}, {pad2(index + 1)}
    </p>
    <p className="mt-2 text-sm leading-6 text-ink-muted">
     Published events and programmes will appear here.
    </p>
   </div>
  </article>
 );
}

function HomeSkeleton() {
 return (
  <div
   aria-busy="true"
   aria-label="Loading site content"
   className="animate-pulse"
  >
   <section className="border-b border-hairline bg-canvas-alt">
    <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pb-16 pt-12 sm:px-8 lg:grid-cols-12 lg:pb-24 lg:pt-20">
     <div className="space-y-6 lg:col-span-6">
      <div className="h-8 w-56 rounded-lg bg-surface" />
      <div className="h-14 w-full max-w-lg rounded-xl bg-surface" />
      <div className="h-14 w-3/4 rounded-xl bg-surface" />
      <div className="h-5 w-full max-w-md rounded bg-surface" />
      <div className="flex gap-3">
       <div className="h-12 w-40 rounded-lg bg-surface" />
       <div className="h-12 w-36 rounded-lg bg-surface" />
      </div>
      <div className="h-px w-full bg-hairline" />
      <div className="h-4 w-72 bg-surface" />
     </div>
     <div className="aspect-[4/3] w-full rounded-2xl bg-surface lg:col-span-6 lg:aspect-[5/4]" />
    </div>
   </section>
   <div className="mx-auto w-full max-w-6xl space-y-6 px-5 py-16 sm:px-8">
    <div className="h-4 w-28 rounded bg-surface" />
    <div className="aspect-[16/10] w-full rounded-3xl bg-surface sm:aspect-[3/1]" />
   </div>
  </div>
 );
}

function campusLightboxItems(media: MediaItem[]): LightboxItem[] {
 return media.map((item, index) => {
  const fallbackTitle = `Campus photo ${pad2(index + 1)}`;
  return {
   id: item.id,
   src: item.urls.banner,
   title: item.title.trim() || fallbackTitle,
   caption: item.description.trim() || item.altText.trim(),
   alt: item.altText.trim() || item.title.trim() || fallbackTitle,
  };
 });
}

function galleryLightboxItems(media: MediaItem[]): LightboxItem[] {
 return media.map((item, index) => {
  const fallbackTitle = `Gallery photo ${pad2(index + 1)}`;
  return {
   id: item.id,
   src: item.urls.banner,
   title: item.title.trim() || fallbackTitle,
   caption: item.description.trim() || item.altText.trim(),
   alt: item.altText.trim() || item.title.trim() || fallbackTitle,
  };
 });
}

export function PublicHome() {
 const [data, setData] = useState<PublicHomeData | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
 const [lightbox, setLightbox] = useState<{
  items: LightboxItem[];
  index: number;
 } | null>(null);

 const fetchHome = useCallback(async () => {
  try {
   const payload = await api.get<PublicHomeData>("/public/home");
   return { payload, error: null as string | null };
  } catch (cause) {
   return { payload: null as PublicHomeData | null, error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   // No state updates before the first await: avoids synchronous effect renders.
   const result = await fetchHome();
   if (!active) return;
   if (result.payload) {
    setData(result.payload);
    setError(null);
   } else {
    setError(result.error);
   }
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [fetchHome]);

 const retry = useCallback(async () => {
  setLoading(true);
  setError(null);
  const result = await fetchHome();
  if (result.payload) setData(result.payload);
  else setError(result.error);
  setLoading(false);
 }, [fetchHome]);

 const filteredEvents = useMemo(() => {
  if (!data) return [];
  if (typeFilter === "all") return data.events;
  return data.events.filter((event) => event.type === typeFilter);
 }, [data, typeFilter]);

 const settings = data?.settings ?? null;

 const highlights = useMemo(
  () =>
   [...(settings?.highlights ?? [])]
    .filter((item) => item.label.trim() !== "" || item.value.trim() !== "")
    .sort((a, b) => a.order - b.order),
  [settings],
 );

 const pillars = useMemo(
  () => [...(settings?.wings ?? [])].sort((a, b) => a.order - b.order),
  [settings],
 );

 const roadmap = useMemo(
  () => [...(settings?.pipeline ?? [])].sort((a, b) => a.order - b.order),
  [settings],
 );

 const identityItems = useMemo(
  () =>
   (settings?.identityStrip ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),
  [settings],
 );

 const openCampus = (index: number) => {
  if (!data || data.campusMedia.length === 0) return;
  setLightbox({ items: campusLightboxItems(data.campusMedia), index });
 };

 const openGallery = (index: number) => {
  if (!data || data.galleryMedia.length === 0) return;
  setLightbox({ items: galleryLightboxItems(data.galleryMedia), index });
 };

 const heroEyebrowRaw = settings?.heroEyebrow?.trim() ?? "";
 const heroEyebrow =
  heroEyebrowRaw === "" ||
  heroEyebrowRaw.toUpperCase().includes("FOUNDING CHAPTER") &&
  heroEyebrowRaw.toUpperCase().includes("BUTEX-AFFILIATED")
   ? "Sylhet Textile Engineering College"
   : heroEyebrowRaw;
 const heroPrimaryLabel = settings?.heroPrimaryCtaLabel?.trim() || "Join the Club";
 const heroPrimaryHref = settings?.heroPrimaryCtaUrl?.trim() || "/join";
 const heroSecondaryLabel = settings?.heroSecondaryCtaLabel?.trim() || "Explore Events";
 const heroSecondaryHref = settings?.heroSecondaryCtaUrl?.trim() || "/#events";
 const foundingYear =
  settings?.foundingDate?.trim().slice(0, 4) || "2025";
 const contactEmail = settings?.contactEmail?.trim() ?? "";
 const hasFilters = typeFilter !== "all";

 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   {data &&
   settings?.announcementIsActive &&
   settings.announcementText.trim() !== "" ? (
    <div className="bg-navy text-canvas">
     <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 py-2.5 text-center text-xs leading-5 sm:px-8">
      <span className="text-canvas/90">{settings.announcementText}</span>
      {settings.announcementLink.trim() ? (
       <SmartLink
        href={settings.announcementLink}
        className="font-semibold text-white underline decoration-canvas/35 underline-offset-4 transition-colors hover:decoration-white"
       >
        Learn more →
       </SmartLink>
      ) : null}
     </div>
    </div>
   ) : null}

   <Navbar />

   {loading && !data ? (
    <main className="flex-1">
     <HomeSkeleton />
    </main>
   ) : error && !data ? (
    <main className="flex flex-1 items-center justify-center px-5 py-24 sm:px-8">
     <div className="w-full max-w-lg rounded-3xl border border-hairline bg-canvas p-8 sm:p-10">
      <p className="text-sm font-medium text-navy">
       Career Club STEC
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-ink">
       Site content is unavailable
      </h1>
      <p className="mt-3 text-sm leading-6 text-ink-muted">{error}</p>
      <button
       type="button"
       onClick={() => void retry()}
       className={cn(NAVY_BUTTON, "mt-6")}
      >
       Try again
       <span aria-hidden>→</span>
      </button>
     </div>
    </main>
   ) : data && settings ? (
    <main className="flex-1">
     {/* ------------------------------ Hero ------------------------------ */}
     <section
      id="home"
      className="relative scroll-mt-24 border-b border-hairline bg-canvas-alt"
     >
      <div className="mx-auto grid w-full max-w-6xl items-center gap-7 px-5 pb-10 pt-6 sm:gap-9 sm:px-8 sm:pb-12 sm:pt-8 lg:grid-cols-12 lg:gap-10 lg:pb-14 lg:pt-10">
       <div className="lg:col-span-6">
        <p className="ccs-rise text-sm font-medium text-ink-muted">
         {heroEyebrow}
        </p>

        <h1 className="ccs-rise ccs-rise-delay-1 mt-3.5 max-w-[15ch] text-balance font-display text-[clamp(2.25rem,3.8vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-ink">
         {settings.heroHeadline.trim() || "Shaping Sylhet's Next Textile Leaders."}
        </h1>

        {settings.heroSubheadline.trim() ? (
         <p className="ccs-rise ccs-rise-delay-2 mt-4 max-w-[44ch] text-[15px] leading-7 text-ink-muted sm:text-base">
          {settings.heroSubheadline}
         </p>
        ) : null}

        <div className="ccs-rise ccs-rise-delay-3 mt-6 flex flex-wrap items-center gap-3">
         <SmartLink href={heroPrimaryHref} className={NAVY_BUTTON}>
          {heroPrimaryLabel}
          <span
           aria-hidden
           className="transition-transform duration-200 group-hover:translate-x-1"
          >
           →
          </span>
         </SmartLink>
         <SmartLink href={heroSecondaryHref} className={GHOST_BUTTON}>
          {heroSecondaryLabel}
         </SmartLink>
        </div>

        <div className="ccs-rise ccs-rise-delay-4 mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-hairline pt-4 text-xs text-ink-muted">
         {highlights.length > 0 ? (
          highlights.slice(0, 3).map((item, index) => (
           <span
            key={`${item.label}-${index}`}
            className={cn(
             "inline-flex items-baseline gap-2",
             index > 0 && "border-l border-hairline pl-5",
            )}
           >
            <span className="font-semibold tabular-nums text-ink">
             {item.value}
            </span>
            <span>{item.label}</span>
           </span>
          ))
         ) : (
          <>
           <span className="font-medium tabular-nums">Est. {foundingYear}</span>
           <span className="border-l border-hairline pl-5 font-medium">
            4 Departments
           </span>
           <span className="border-l border-hairline pl-5 font-medium">
            Sylhet Campus
           </span>
           <span className="border-l border-hairline pl-5 font-medium">
            Affiliated with BUTEX
           </span>
          </>
         )}
        </div>
       </div>

       <div className="ccs-rise ccs-rise-delay-2 relative w-full lg:col-span-6">
        <HeroCarousel banners={data.banners} />
       </div>
      </div>
     </section>

     {/* ------------------------ Identity strip ------------------------ */}
     {identityItems.length > 0 ? (
      <section
       aria-label="Departments and affiliation"
       className="border-b border-hairline bg-canvas"
      >
       <div className="no-scrollbar mx-auto flex w-full max-w-6xl shrink-0 items-center gap-6 overflow-x-auto px-5 py-3.5 sm:justify-between sm:px-8">
        {identityItems.map((item, index) => (
         <span
          key={`${item}-${index}`}
          className={cn(
           "shrink-0 text-xs font-medium text-ink-muted",
           index > 0 && "sm:border-l sm:border-hairline sm:pl-6",
          )}
         >
          {item}
         </span>
        ))}
       </div>
      </section>
     ) : null}

     {/* ---------------------------- Spotlight -------------------------- */}
     <Reveal>
      <SpotlightSection event={data.spotlight} />
     </Reveal>

     <Reveal>
      <section
       id="academics"
       className="scroll-mt-24 border-b border-hairline bg-canvas"
      >
       <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
        <div className="flex flex-col gap-5 rounded-2xl border border-hairline bg-surface p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
         <div>
          <h2 className="font-display text-2xl font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-3xl">
           Academics
          </h2>
          <p className="mt-2 max-w-[62ch] text-[15px] leading-7 text-ink-muted">
           Class routines, off-day updates, lecture notes, and past exam
           questions for approved STEC students.
          </p>
         </div>
         <Link href="/academics" className={cn(NAVY_BUTTON, "shrink-0")}>
          Go to Academics
          <span
           aria-hidden
           className="transition-transform duration-200 group-hover:translate-x-1"
          >
           →
          </span>
         </Link>
        </div>
       </div>
      </section>
     </Reveal>

     {/* ----------------------------- Focus ----------------------------- */}
     <Reveal>
      <section
       id="focus"
       className="scroll-mt-24 border-b border-hairline bg-canvas"
      >
       <div className={cn(SECTION_PAD, "py-16 lg:py-24")}>
        <div className="grid items-end gap-8 lg:grid-cols-12 lg:gap-12">
         <div className="lg:col-span-7">
          <h2 className="max-w-[18ch] text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl lg:text-[2.75rem]">
           {settings.pillarsTitle?.trim() || "What We Build Together"}
          </h2>
         </div>
         <p className="max-w-[46ch] text-[15px] leading-7 text-ink-muted lg:col-span-5">
          {settings.pillarsIntro?.trim() ||
           "Four practical tracks that connect classroom learning to real career confidence."}
         </p>
        </div>

        {pillars.length > 0 ? (
         <div className="mt-12 border-y border-hairline">
          {pillars.map((item, index) => (
           <article
            key={`${item.name}-${index}`}
            className="grid gap-3 border-b border-hairline py-7 last:border-b-0 sm:grid-cols-12 sm:gap-8"
           >
            <span className="text-xs font-medium tabular-nums text-ink-muted sm:col-span-1">
             {pad2(index + 1)}
            </span>
            <h3 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:col-span-4 sm:text-2xl">
             {item.name}
            </h3>
            <p className="max-w-[58ch] text-[15px] leading-7 text-ink-muted sm:col-span-7">
             {item.description}
            </p>
           </article>
          ))}
         </div>
        ) : null}
       </div>
      </section>
     </Reveal>

     {/* ----------------------------- Events ---------------------------- */}
     <Reveal>
      <section
       id="events"
       className="scroll-mt-24 border-b border-hairline bg-canvas-alt"
      >
       <div className={cn(SECTION_PAD, "py-16 lg:py-24")}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
         <div className="max-w-2xl">
          <h2 className="text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
           {settings.programmesTitle.trim() || "Events & Programmes"}
          </h2>
          {settings.programmesDescription.trim() ? (
           <p className="mt-4 max-w-[62ch] text-[15px] leading-7 text-ink-muted">
            {settings.programmesDescription}
           </p>
          ) : null}
         </div>

         {data.events.length > 0 ? (
          <div
           role="group"
           aria-label="Filter events and programmes"
           className="flex flex-wrap items-center gap-2"
          >
           {TYPE_FILTERS.map((option) => (
            <button
             key={option.value}
             type="button"
             aria-pressed={typeFilter === option.value}
             onClick={() => setTypeFilter(option.value)}
             className={cn(
              "rounded-lg border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy",
              typeFilter === option.value
               ? "border-navy bg-navy text-canvas"
               : "border-hairline bg-canvas text-ink-secondary hover:border-navy hover:text-navy",
             )}
            >
             {option.label}
            </button>
           ))}
          </div>
         ) : null}
        </div>

        {data.events.length === 0 ? (
         <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
           <EventPlaceholderCard key={index} index={index} />
          ))}
         </div>
        ) : filteredEvents.length === 0 ? (
         <div className="mt-10 rounded-2xl border border-dashed border-line-strong bg-canvas px-6 py-12 text-center">
          <p className="text-sm text-ink-muted">
           Nothing matches this filter yet.
          </p>
          {hasFilters ? (
           <button
            type="button"
            onClick={() => setTypeFilter("all")}
            className="mt-4 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
           >
            Show everything
           </button>
          ) : null}
         </div>
        ) : (
         <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((event) => (
           <EventCard key={event.id} event={event} />
          ))}
         </div>
        )}
       </div>
      </section>
     </Reveal>

     {/* --------------------- Executive Showcase ----------------------- */}
     <ExecutiveShowcase />

     {/* -------------------- Department Top Results -------------------- */}
     <Reveal>
      <DepartmentTopResults />
     </Reveal>

     {/* --------------------- About + Roadmap --------------------------- */}
     <Reveal>
      <section
       id="about"
       className="scroll-mt-24 border-b border-hairline bg-canvas-alt"
      >
       <div className={cn(SECTION_PAD, "py-16 lg:py-24")}>
        <div className="grid overflow-hidden rounded-3xl border border-hairline bg-canvas lg:grid-cols-12">
         <div className="relative bg-navy p-8 text-canvas sm:p-10 lg:col-span-5 lg:p-12">
          <h2 className="max-w-[16ch] text-balance font-display text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-white sm:text-4xl">
           {settings.aboutTitle.trim() || "Why Join Now"}
          </h2>
          {settings.aboutDescription.trim() ? (
           <p className="mt-5 max-w-[46ch] whitespace-pre-line text-[15px] leading-7 text-canvas/80">
            {settings.aboutDescription}
           </p>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3">
           <Link href="/join" className={WHITE_BUTTON}>
            Join the Club
            <span
             aria-hidden
             className="transition-transform duration-200 group-hover:translate-x-1"
            >
             →
            </span>
           </Link>
           <a href="#focus" className={DARK_GHOST_BUTTON}>
            Explore Our Focus
           </a>
          </div>
         </div>

         <div className="bg-surface p-8 text-ink sm:p-10 lg:col-span-7 lg:p-12">
          <p className="text-sm font-medium text-ink-muted">
           Founding Chapter Roadmap
          </p>
          {roadmap.length > 0 ? (
           <div className="mt-7 grid gap-7 sm:grid-cols-3">
            {roadmap.map((step, index) => (
             <div
              key={`${step.stage}-${index}`}
              className="border-t border-navy/15 pt-6"
             >
              <p className="text-xs font-medium text-navy">
               {step.stage.trim() || `STEP ${pad2(index + 1)}`}
              </p>
              <h3 className="mt-3 font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
               {step.title}
              </h3>
              <p className="mt-2.5 text-sm leading-6 text-ink-muted">
               {step.description}
              </p>
             </div>
            ))}
           </div>
          ) : null}
         </div>
        </div>
       </div>
      </section>
     </Reveal>

     {/* ----------------------------- Campus ---------------------------- */}
     <Reveal>
      <section
       id="campus"
       className="scroll-mt-24 border-b border-hairline bg-canvas"
      >
       <div className={cn(SECTION_PAD, "py-16 lg:py-24")}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
         <div className="max-w-2xl">
          <h2 className="text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
           {settings.campusTitle.trim() || "Campus at STEC"}
          </h2>
          {settings.campusDescription.trim() ? (
           <p className="mt-4 max-w-[62ch] text-[15px] leading-7 text-ink-muted">
            {settings.campusDescription}
           </p>
          ) : null}
         </div>
         {data.campusMedia.length > 0 ? (
          <p className="shrink-0 text-sm text-ink-muted tabular-nums">
           {data.campusMedia.length} photos
          </p>
         ) : null}
        </div>

        {data.campusMedia.length > 0 ? (
         <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:auto-rows-[190px] lg:grid-cols-4">
          {data.campusMedia.map((item, index) => {
           const campusCount = data.campusMedia.length;
           const isFeature = index === 0;
           const isWide = index === 3 && campusCount >= 4;
           const tileLayout =
            campusCount === 1
             ? "sm:col-span-2 lg:col-span-4 lg:row-span-2 aspect-[16/10] sm:aspect-[16/7] lg:aspect-auto"
             : campusCount === 2
              ? "sm:col-span-1 lg:col-span-2 lg:row-span-2 aspect-[4/3] lg:aspect-auto"
              : campusCount === 3
               ? isFeature
                ? "sm:col-span-2 lg:col-span-2 lg:row-span-2 aspect-[4/3] lg:aspect-auto"
                : "sm:col-span-1 lg:col-span-2 aspect-[4/3] lg:aspect-auto"
               : isFeature
                ? "sm:col-span-2 lg:col-span-2 lg:row-span-2 aspect-[4/3] lg:aspect-auto"
                : isWide
                 ? "sm:col-span-2 lg:col-span-2 aspect-[16/9] sm:aspect-[2/1] lg:aspect-auto"
                 : "sm:col-span-1 lg:col-span-1 aspect-[4/3] lg:aspect-auto";
           const tileSizes =
            campusCount === 1
             ? "(min-width: 1024px) 1088px, 100vw"
             : campusCount === 2 || isFeature || isWide
              ? "(min-width: 1024px) 50vw, 100vw"
              : "(min-width: 1024px) 25vw, 50vw";
           return (
            <button
             key={item.id}
             type="button"
             onClick={() => openCampus(index)}
             className={cn(
              "group relative overflow-hidden rounded-2xl border border-hairline bg-surface text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy",
              tileLayout,
             )}
            >
             <Image
              src={item.urls.card}
              alt={
               item.altText ||
               item.title ||
               `Campus photo ${index + 1}`
              }
              fill
              unoptimized
              sizes={tileSizes}
              className="object-cover contrast-[1.02]"
             />
             <span
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-ink/65 via-ink/5 to-transparent"
             />
             <span className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
              <span className="block font-display text-base font-semibold leading-snug tracking-[-0.01em] text-white sm:text-lg">
               {item.title.trim() ||
                `Campus photo ${index + 1}`}
              </span>
              {item.description.trim() ? (
               <span className="mt-1 line-clamp-1 block text-xs text-white/80">
                {item.description}
               </span>
              ) : null}
             </span>
            </button>
           );
          })}
         </div>
        ) : (
         <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:auto-rows-[190px] lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
           <PhotoPlaceholder
            key={index}
            label={CHROME.campusFrame}
            note={
             index === 0
              ? "Campus photos will appear here once added in the Admin panel."
              : undefined
            }
            className={cn(
             "w-full rounded-2xl",
             index === 0 &&
              "aspect-[4/3] sm:col-span-2 lg:col-span-2 lg:row-span-2 lg:aspect-auto",
             index === 3 &&
              "aspect-[16/9] sm:col-span-2 lg:col-span-2 lg:aspect-auto",
             index > 0 &&
              index !== 3 &&
              "aspect-[4/3] sm:col-span-1 lg:aspect-auto",
            )}
           />
          ))}
         </div>
        )}
       </div>
      </section>
     </Reveal>

     {/* ----------------------------- Gallery --------------------------- */}
     <Reveal>
      <section
       id="gallery"
       className="scroll-mt-24 border-b border-hairline bg-canvas-alt"
      >
       <div className={cn(SECTION_PAD, "py-16 lg:py-24")}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
         <div className="max-w-2xl">
          <h2 className="text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
           {settings.galleryTitle?.trim() || "From the First Chapter"}
          </h2>
          {settings.galleryDescription?.trim() ? (
           <p className="mt-4 max-w-[62ch] text-[15px] leading-7 text-ink-muted">
            {settings.galleryDescription}
           </p>
          ) : null}
         </div>
         {data.galleryMedia.length > 0 ? (
          <p className="shrink-0 text-sm text-ink-muted tabular-nums">
           {data.galleryMedia.length} photos
          </p>
         ) : null}
        </div>

        {data.galleryMedia.length > 0 ? (
         <div className="no-scrollbar -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8">
          {data.galleryMedia.map((item, index) => (
           <button
            key={item.id}
            type="button"
            onClick={() => openGallery(index)}
            className={cn(
             "group relative h-72 shrink-0 snap-start overflow-hidden rounded-2xl border border-hairline bg-surface text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:h-80 lg:h-[22rem]",
             index % 3 === 0
              ? "w-[280px] sm:w-[360px]"
              : "w-[236px] sm:w-[300px]",
            )}
           >
            <Image
             src={item.urls.card}
             alt={
              item.altText ||
              item.title ||
              `Gallery photo ${index + 1}`
             }
             fill
             unoptimized
             sizes="(min-width: 640px) 360px, 280px"
             className="object-cover contrast-[1.02]"
            />
            <span
             aria-hidden
             className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/5 to-transparent"
            />
            <span className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
             <span className="block font-display text-base font-semibold leading-snug tracking-[-0.01em] text-white sm:text-lg">
              {item.title.trim() ||
               `Gallery photo ${pad2(index + 1)}`}
             </span>
             {item.description.trim() ? (
              <span className="mt-1 line-clamp-1 block text-xs text-white/80">
               {item.description}
              </span>
             ) : null}
            </span>
           </button>
          ))}
         </div>
        ) : (
         <div className="mt-10 flex flex-col items-start justify-between gap-5 rounded-2xl border border-dashed border-line-strong bg-canvas px-6 py-10 sm:flex-row sm:items-center sm:py-12">
          <div>
           <p className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
            The gallery is just getting started.
           </p>
           <p className="mt-1.5 max-w-[54ch] text-sm leading-6 text-ink-muted">
            Club photos will appear here as the first workshops and
            campus moments happen. Add photos from the admin panel
            anytime.
           </p>
          </div>
          <AdminInlineLink label="Add gallery photos" />
         </div>
        )}
       </div>
      </section>
     </Reveal>

     {/* ------------------------ Choose Your Path ----------------------- */}
     <Reveal>
      <section
       id="pathways"
       aria-labelledby="pathways-heading"
       className="scroll-mt-24 border-b border-hairline bg-canvas"
      >
       <div className={cn(SECTION_PAD, "py-16 lg:py-24")}>
        <h2
         id="pathways-heading"
         className="max-w-[20ch] text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl"
        >
         {settings.pathwaysTitle?.trim() || "Choose Your Path"}
        </h2>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
         <article className="flex flex-col rounded-3xl bg-navy p-8 text-canvas sm:p-10 lg:p-12">
          <h3 className="font-display text-2xl font-semibold leading-[1.1] tracking-[-0.025em] text-white sm:text-3xl">
           {settings.pathwaysStudentTitle?.trim() || "For STEC Students"}
          </h3>
          <p className="mt-4 max-w-[46ch] text-[15px] leading-7 text-canvas/80">
           {settings.pathwaysStudentText?.trim() ||
            "Every STEC student is a club member by default. Create your student account for workshops, CV clinics, class updates and a study library built around your batch."}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
           <SmartLink href={heroPrimaryHref} className={WHITE_BUTTON}>
            {heroPrimaryLabel}
            <span
             aria-hidden
             className="transition-transform duration-200 group-hover:translate-x-1"
            >
             →
            </span>
           </SmartLink>
           <SmartLink
            href={heroSecondaryHref}
            className={DARK_GHOST_BUTTON}
           >
            {heroSecondaryLabel}
           </SmartLink>
          </div>
         </article>

         <article className="flex flex-col rounded-3xl border border-hairline bg-surface p-8 text-ink sm:p-10 lg:p-12">
          <h3 className="font-display text-2xl font-semibold leading-[1.1] tracking-[-0.025em] text-navy sm:text-3xl">
           {settings.pathwaysGuestTitle?.trim() ||
            "For Industry & Guests"}
          </h3>
          <p className="mt-4 max-w-[46ch] text-[15px] leading-7 text-ink-muted">
           {settings.pathwaysGuestText?.trim() ||
            "Mentor students, host a factory visit, or speak at a session. We would love to hear from you."}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
           <a href="#contact" className={NAVY_BUTTON}>
            Contact the Club
            <span
             aria-hidden
             className="transition-transform duration-200 group-hover:translate-x-1"
            >
             →
            </span>
           </a>
           {contactEmail ? (
            <a
             href={`mailto:${contactEmail}`}
             className="inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-canvas px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
            >
             Email the Club
            </a>
           ) : null}
          </div>
          <p className="mt-6 text-sm text-ink-secondary">
           Want to support the club?{" "}
           <Link
            href="/donate"
            className="font-medium text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
           >
            Donate
           </Link>
          </p>
         </article>
        </div>
       </div>
      </section>
     </Reveal>
    </main>
   ) : null}

   <Footer settings={settings} />

   {lightbox ? (
    <Lightbox
     items={lightbox.items}
     index={lightbox.index}
     onClose={() => setLightbox(null)}
     onIndexChange={(index) =>
      setLightbox((current) => (current ? { ...current, index } : current))
     }
    />
   ) : null}
  </div>
 );
}
