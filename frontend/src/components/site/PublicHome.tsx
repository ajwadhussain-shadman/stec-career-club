"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
 AssemblePlate,
 AssembleSeam,
 AssembleSection,
 AssembleSweep,
} from "@/components/SuitAssemble";
import {
 COMPACT_FILTER_ACTIVE,
 COMPACT_FILTER_BUTTON,
 COMPACT_FILTER_INACTIVE,
 COMPACT_PRIMARY_BUTTON,
 COMPACT_SECONDARY_BUTTON,
 PAGE_CONTAINER,
 SECTION_HEADING,
 SECTION_PADDING,
 SECTION_SUBTITLE,
} from "@/config/site";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { foundingYearOf } from "@/lib/founding";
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
import { SmartLink } from "./SmartLink";
import { SpotlightSection } from "./SpotlightSection";
import { SuitChassisStrip } from "./SuitChassisStrip";
import { DepartmentTopResults } from "./TopResultsPublicSection";

const TYPE_FILTERS = [
 { value: "all", label: "All" },
 { value: "event", label: "Events" },
 { value: "program", label: "Programmes" },
] as const;

type TypeFilter = (typeof TYPE_FILTERS)[number]["value"];

const pad2 = (value: number) => String(value).padStart(2, "0");

function mediaLightboxItems(
 media: MediaItem[],
 label: string,
): LightboxItem[] {
 return media.map((item, index) => {
  const fallbackTitle = `${label} ${pad2(index + 1)}`;
  return {
   id: item.id,
   src: item.urls.banner,
   title: item.title.trim() || fallbackTitle,
   caption: item.description.trim() || item.altText.trim(),
   alt: item.altText.trim() || item.title.trim() || fallbackTitle,
  };
 });
}

function HomeSkeleton() {
 return (
  <div
   aria-busy="true"
   aria-label="Loading site content"
   className="animate-pulse"
  >
   <section className="relative flex min-h-[300px] w-full items-center overflow-hidden bg-[#0F213D] px-4 py-8 sm:min-h-[340px] sm:px-6 sm:py-10 md:min-h-[440px] md:max-h-[78vh] md:px-0 md:py-0 lg:h-[500px] xl:h-[540px]">
    <div className="mx-auto w-full max-w-[1200px] md:px-6 lg:px-8">
     <div className="w-full max-w-[560px] space-y-4 md:max-w-[540px]">
      <div className="h-4 w-52 rounded bg-white/20" />
      <div className="h-12 w-full max-w-lg rounded-xl bg-white/15" />
      <div className="h-4 w-full max-w-md rounded bg-white/15" />
      <div className="flex gap-3">
       <div className="h-10 w-36 rounded-md bg-white/20" />
       <div className="h-10 w-32 rounded-md bg-white/10" />
      </div>
     </div>
    </div>
   </section>
   <div className={cn(PAGE_CONTAINER, "space-y-5 py-10 sm:py-12 lg:py-14")}>
    <div className="h-4 w-28 rounded bg-surface" />
    <div className="h-48 w-full rounded-2xl bg-surface" />
   </div>
  </div>
 );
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

 // Refresh fresh CMS data when returning to the tab/window (for example after
 // uploading or activating a hero banner in admin) so active banners appear
 // immediately without a stale cached payload.
 useEffect(() => {
  let active = true;
  let inFlight = false;
  const refresh = async () => {
   if (inFlight) return;
   inFlight = true;
   try {
    const result = await fetchHome();
    if (!active || !result.payload) return;
    setData(result.payload);
    setError(null);
   } finally {
    inFlight = false;
   }
  };
  const handleVisibility = () => {
   if (document.visibilityState === "visible") void refresh();
  };
  const handlePageShow = () => {
   void refresh();
  };
  window.addEventListener("focus", handlePageShow);
  window.addEventListener("pageshow", handlePageShow);
  document.addEventListener("visibilitychange", handleVisibility);
  return () => {
   active = false;
   window.removeEventListener("focus", handlePageShow);
   window.removeEventListener("pageshow", handlePageShow);
   document.removeEventListener("visibilitychange", handleVisibility);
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

 const proofItems = useMemo(() => {
  if (highlights.length > 0) {
   return highlights.slice(0, 3).map((item) => ({
    value: item.value.trim(),
    label: item.label.trim(),
   }));
  }
  const fallback: Array<{ value: string; label: string }> = [
   { value: "", label: `Est. ${foundingYearOf(settings?.foundingDate)}` },
   { value: "", label: "4 Departments" },
   { value: "", label: "Sylhet Campus" },
   { value: "", label: "Affiliated with BUTEX" },
  ];
  return fallback;
 }, [highlights, settings]);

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
  setLightbox({ items: mediaLightboxItems(data.campusMedia, "Campus photo"), index });
 };

 const openGallery = (index: number) => {
  if (!data || data.galleryMedia.length === 0) return;
  setLightbox({ items: mediaLightboxItems(data.galleryMedia, "Gallery photo"), index });
 };

 const heroEyebrowRaw = settings?.heroEyebrow?.trim() ?? "";
 const heroEyebrow =
  heroEyebrowRaw === "" ||
  (heroEyebrowRaw.toUpperCase().includes("FOUNDING CHAPTER") &&
   heroEyebrowRaw.toUpperCase().includes("BUTEX-AFFILIATED"))
   ? "Sylhet Textile Engineering College"
   : heroEyebrowRaw;
 const heroPrimaryLabel = settings?.heroPrimaryCtaLabel?.trim() || "Join the Club";
 const heroPrimaryHref = settings?.heroPrimaryCtaUrl?.trim() || "/join";
 const heroSecondaryLabel = settings?.heroSecondaryCtaLabel?.trim() || "Explore Events";
 const heroSecondaryHref = settings?.heroSecondaryCtaUrl?.trim() || "/#events";
 const contactEmail = settings?.contactEmail?.trim() ?? "";
 const hasFilters = typeFilter !== "all";

 const eventFilters =
  data && data.events.length > 0 ? (
   <div
    role="group"
    aria-label="Filter events and programmes"
    className="flex flex-wrap items-center gap-1.5"
   >
    {TYPE_FILTERS.map((option) => (
     <button
      key={option.value}
      type="button"
      aria-pressed={typeFilter === option.value}
      onClick={() => setTypeFilter(option.value)}
      className={cn(
       COMPACT_FILTER_BUTTON,
       typeFilter === option.value
        ? COMPACT_FILTER_ACTIVE
        : COMPACT_FILTER_INACTIVE,
      )}
     >
      {option.label}
     </button>
    ))}
   </div>
  ) : null;

 return (
  <div className="flex min-h-screen flex-col overflow-x-clip bg-canvas-alt">
   {data &&
   settings?.announcementIsActive &&
   settings.announcementText.trim() !== "" ? (
    <div className="bg-navy text-canvas">
     <div
      className={cn(
       PAGE_CONTAINER,
       "flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2 text-center text-[12px] leading-5",
      )}
     >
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
    <main className="flex flex-1 items-center justify-center px-4 py-20 sm:px-6">
     <div className="w-full max-w-lg rounded-2xl border border-hairline bg-canvas p-6 sm:p-8">
      <p className="text-[13px] font-medium text-navy">Career Club STEC</p>
      <h1 className="mt-2.5 font-display text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[1.7rem]">
       Site content is unavailable
      </h1>
      <p className="mt-2.5 text-[13.5px] leading-[1.55] text-ink-muted">{error}</p>
      <button
       type="button"
       onClick={() => void retry()}
       className={cn(COMPACT_PRIMARY_BUTTON, "mt-5")}
      >
       Try again <span aria-hidden>→</span>
      </button>
     </div>
    </main>
   ) : data && settings ? (
    <main className="flex-1">
     <HeroCarousel banners={data.banners}>
      <div className="w-full">
       <div className="mx-auto w-full max-w-[1200px] md:px-6 lg:px-8">
        <div className="relative w-full min-w-0 max-w-[560px] md:max-w-[540px]">
         <AssemblePlate direction="top" delay={0} immediate className="w-fit">
          <p className="text-[12px] font-medium text-white/80 sm:text-[13px]">
           {heroEyebrow}
          </p>
         </AssemblePlate>

         <AssemblePlate
          direction="left"
          delay={90}
          immediate
          clip
          className="mt-1.5"
         >
          <h1 className="break-words text-balance font-display text-[1.6rem] font-semibold leading-[1.08] tracking-[-0.025em] text-white sm:text-[2rem] md:text-[clamp(2.15rem,3.4vw,3.15rem)]">
           {settings.heroHeadline.trim() || "Shaping Sylhet's Next Textile Leaders."}
          </h1>
         </AssemblePlate>

         {settings.heroSubheadline.trim() ? (
          <AssemblePlate direction="bottom" delay={190} immediate className="mt-2.5">
           <p className="max-w-[38ch] text-[13.5px] leading-[1.5] text-white/85 sm:text-[14.5px] md:max-w-[46ch]">
            {settings.heroSubheadline}
           </p>
          </AssemblePlate>
         ) : null}

         <AssemblePlate
          direction="bottom"
          delay={280}
          immediate
          className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-5"
         >
          <SmartLink
           href={heroPrimaryHref}
           className="group inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-white px-3.5 text-[13px] font-medium text-[#14294B] transition-colors hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:h-10 md:px-4 md:text-[13.5px]"
          >
           {heroPrimaryLabel}
           <span
            aria-hidden
            className="transition-transform duration-200 group-hover:translate-x-0.5"
           >
            →
           </span>
          </SmartLink>
          <SmartLink
           href={heroSecondaryHref}
           className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-white/40 bg-transparent px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:h-10 md:px-4 md:text-[13.5px]"
          >
           {heroSecondaryLabel}
          </SmartLink>
         </AssemblePlate>

         {proofItems.length > 0 ? (
          <AssemblePlate
           direction="bottom"
           delay={340}
           immediate
           className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-white/15 pt-3 text-[11.5px] text-white/70 sm:mt-4 md:mt-5 md:gap-x-4 md:pt-3.5 md:text-[12px] md:text-white/75"
          >
           {proofItems.map((item, index) => (
            <span
             key={`${item.label}-${index}`}
             className={cn(
              "inline-flex items-baseline gap-1.5",
              index > 0 && "md:border-l md:border-white/15 md:pl-4",
             )}
            >
             {item.value ? (
              <span className="font-semibold tabular-nums text-white">
               {item.value}
              </span>
             ) : null}
             <span>{item.label}</span>
            </span>
           ))}
          </AssemblePlate>
         ) : null}

         <AssemblePlate
          direction="center"
          delay={360}
          immediate
          brackets
          bracketTone="amber"
          className="pointer-events-none absolute -inset-x-2 -inset-y-1.5 z-[1]"
         />
        </div>
       </div>
      </div>
     </HeroCarousel>

     {identityItems.length > 0 ? (
      <SuitChassisStrip items={identityItems} />
     ) : null}

     <RevealSection>
      <SpotlightSection
       event={data.spotlight}
       foundingDate={settings.foundingDate}
       identityNote={settings.disambiguationLine}
       pillars={pillars}
      />
     </RevealSection>

     <RevealSection>
      <section
       id="academics"
       className="scroll-mt-20 border-b border-hairline bg-canvas"
      >
       <div className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
        <div className="relative mb-4 h-[2px] overflow-hidden">
         <AssembleSeam accent="#14294B" delay={0} />
         <AssembleSweep
          tone="light"
          delay={160}
          className="absolute inset-x-0 top-0"
         />
        </div>
        <AssemblePlate
         direction="bottom"
         delay={90}
         brackets
         bracketTone="navy"
         className="flex flex-col gap-4 rounded-2xl border border-hairline bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
         <div className="min-w-0">
          <h2 className={SECTION_HEADING}>Academics</h2>
          <p className={cn(SECTION_SUBTITLE, "mt-1.5")}>
           Class routines, off-day updates, lecture notes, and past exam
           questions for approved STEC students.
          </p>
         </div>
         <Link
          href="/academics"
          className={cn(COMPACT_PRIMARY_BUTTON, "w-fit shrink-0")}
         >
          Go to Academics <span aria-hidden>→</span>
         </Link>
        </AssemblePlate>
       </div>
      </section>
     </RevealSection>

     <RevealSection>
      <AssembleSection
       id="focus"
       title={settings.pillarsTitle?.trim() || "What We Build Together"}
       subtitle={
        settings.pillarsIntro?.trim() ||
        "Four practical tracks that connect classroom learning to real career confidence."
       }
       seeAllHref="/about"
       itemCount={pillars.length}
       empty={
        <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong bg-canvas px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
         <p className="text-[13.5px] leading-[1.55] text-ink-muted">
          Focus areas will appear here once added in the admin panel.
         </p>
         <AdminInlineLink label="Edit focus areas" />
        </div>
       }
      >
       {pillars.map((item, index) => (
        <article
         key={`${item.name}-${index}`}
         className="flex h-full w-[250px] min-w-0 shrink-0 flex-col rounded-2xl border border-hairline bg-canvas p-4 sm:w-[270px] lg:w-[280px]"
        >
         <span className="text-[11px] font-medium tabular-nums text-ink-muted">
          {pad2(index + 1)}
         </span>
         <h3 className="mt-2 font-display text-[15px] font-semibold leading-[1.3] text-ink">
          {item.name}
         </h3>
         <p className="mt-2 text-[12.5px] leading-[1.55] text-ink-muted sm:text-[13px]">
          {item.description}
         </p>
        </article>
       ))}
      </AssembleSection>
     </RevealSection>

     <RevealSection>
      <AssembleSection
       id="events"
       title={settings.programmesTitle.trim() || "Events & Programmes"}
       subtitle={
        settings.programmesDescription.trim() ||
        "Workshops, career clinics, factory visits and campus sessions."
       }
       seeAllHref="/events"
       filters={eventFilters}
       sectionClassName="bg-canvas-alt"
       trackBrackets
       bracketTone="navy"
       itemCount={filteredEvents.length}
       empty={
        data.events.length === 0 ? (
         <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong bg-canvas px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-[54ch] text-[13.5px] leading-[1.55] text-ink-muted">
           Published events and programmes will appear here once added in the
           admin panel.
          </p>
          <AdminInlineLink label="Add an event" />
         </div>
        ) : (
         <div className="rounded-2xl border border-dashed border-line-strong bg-canvas px-5 py-5 text-center">
          <p className="text-[13.5px] leading-[1.55] text-ink-muted">
           Nothing matches this filter yet.
          </p>
          {hasFilters ? (
           <button
            type="button"
            onClick={() => setTypeFilter("all")}
            className="mt-2 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
           >
            Show everything
           </button>
          ) : null}
         </div>
        )
       }
      >
       {filteredEvents.map((event) => (
        <EventCard
         key={event.id}
         event={event}
         className="w-[260px] min-w-0 shrink-0 sm:w-[280px] lg:w-[295px]"
        />
       ))}
      </AssembleSection>
     </RevealSection>

     <RevealSection>
      <ExecutiveShowcase />
     </RevealSection>

     <RevealSection>
      <DepartmentTopResults />
     </RevealSection>

     <RevealSection>
      <AssembleSection
       id="about"
       title={settings.aboutTitle.trim() || "Why Join Now"}
       subtitle="Founding Chapter Roadmap"
       seeAllHref="/about"
       sectionClassName="bg-canvas-alt"
       itemCount={roadmap.length + 1}
      >
       <article className="flex h-full w-[280px] min-w-0 shrink-0 flex-col rounded-2xl bg-navy p-5 text-canvas sm:w-[320px] lg:w-[340px]">
        {settings.aboutDescription.trim() ? (
         <p className="max-w-[46ch] whitespace-pre-line text-[13.5px] leading-[1.6] text-canvas/80">
          {settings.aboutDescription}
         </p>
        ) : null}
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
         <Link
          href="/join"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-[13px] font-semibold text-navy transition-colors hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
         >
          Join the Club <span aria-hidden>→</span>
         </Link>
         <a
          href="#focus"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-canvas/30 px-3.5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-canvas/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
         >
          Explore Our Focus
         </a>
        </div>
       </article>
       {roadmap.map((step, index) => (
        <article
         key={`${step.stage}-${index}`}
         className="flex h-full w-[230px] min-w-0 shrink-0 flex-col rounded-2xl border border-hairline bg-canvas p-4 sm:w-[250px]"
        >
         <p className="text-[11px] font-medium text-navy">
          {step.stage.trim() || `STEP ${pad2(index + 1)}`}
         </p>
         <h3 className="mt-2 font-display text-[15px] font-semibold leading-[1.3] text-ink">
          {step.title}
         </h3>
         <p className="mt-2 text-[12.5px] leading-[1.55] text-ink-muted sm:text-[13px]">
          {step.description}
         </p>
        </article>
       ))}
      </AssembleSection>
     </RevealSection>

     <RevealSection>
      <AssembleSection
       id="campus"
       title={settings.campusTitle.trim() || "Campus at STEC"}
       subtitle={
        settings.campusDescription.trim() ||
        "Classrooms, labs and shared spaces at Sylhet Textile Engineering College."
       }
       seeAllHref="/campus"
       titleDirection="left"
       trackBrackets
       bracketTone="navy"
       meta={
        data.campusMedia.length > 0 ? (
         <span className="text-[12.5px] text-ink-muted tabular-nums">
          {data.campusMedia.length} photos
         </span>
        ) : null
       }
       itemCount={data.campusMedia.length}
       empty={
        <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong bg-canvas px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
         <p className="max-w-[54ch] text-[13.5px] leading-[1.55] text-ink-muted">
          Campus photos will appear here once added in the admin panel.
         </p>
         <AdminInlineLink label="Add campus photos" />
        </div>
       }
      >
       {data.campusMedia.map((item, index) => (
        <button
         key={item.id}
         type="button"
         onClick={() => openCampus(index)}
         className={cn(
          "group relative aspect-[4/3] w-[250px] min-w-0 shrink-0 overflow-hidden rounded-2xl border border-hairline text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:w-[270px] lg:w-[290px]",
          item.fitMode === "contain"
           ? "bg-gradient-to-b from-surface to-ink/10"
           : "bg-surface",
         )}
        >
         <Image
          src={item.urls.card}
          alt={item.altText || item.title || `Campus photo ${index + 1}`}
          fill
          unoptimized
          sizes="(min-width: 1024px) 290px, (min-width: 640px) 270px, 250px"
          className={
           item.fitMode === "contain"
            ? "object-contain p-3"
            : "object-cover contrast-[1.02]"
          }
         />
         <span
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-ink/65 via-ink/5 to-transparent"
         />
         <span className="absolute inset-x-0 bottom-0 p-3.5">
          <span className="block font-display text-[14px] font-semibold leading-[1.3] text-white sm:text-[15px]">
           {item.title.trim() || `Campus photo ${index + 1}`}
          </span>
          {item.description.trim() ? (
           <span className="mt-1 line-clamp-1 block text-[12px] text-white/80">
            {item.description}
           </span>
          ) : null}
         </span>
        </button>
       ))}
      </AssembleSection>
     </RevealSection>

     <RevealSection>
      <AssembleSection
       id="gallery"
       title={settings.galleryTitle?.trim() || "From the First Chapter"}
       subtitle={
        settings.galleryDescription?.trim() ||
        "Workshops, campus moments and student-led events as they happen."
       }
       seeAllHref="/gallery"
       sectionClassName="bg-canvas-alt"
       titleDirection="right"
       trackBrackets
       bracketTone="navy"
       meta={
        data.galleryMedia.length > 0 ? (
         <span className="text-[12.5px] text-ink-muted tabular-nums">
          {data.galleryMedia.length} photos
         </span>
        ) : null
       }
       itemCount={data.galleryMedia.length}
       empty={
        <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong bg-canvas px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
         <p className="max-w-[54ch] text-[13.5px] leading-[1.55] text-ink-muted">
          Club photos will appear here as the first workshops and campus
          moments happen.
         </p>
         <AdminInlineLink label="Add gallery photos" />
        </div>
       }
      >
       {data.galleryMedia.map((item, index) => (
        <button
         key={item.id}
         type="button"
         onClick={() => openGallery(index)}
         className={cn(
          "group relative aspect-[4/3] w-[250px] min-w-0 shrink-0 overflow-hidden rounded-2xl border border-hairline text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:w-[270px] lg:w-[290px]",
          item.fitMode === "contain"
           ? "bg-gradient-to-b from-surface to-ink/10"
           : "bg-surface",
         )}
        >
         <Image
          src={item.urls.card}
          alt={item.altText || item.title || `Gallery photo ${index + 1}`}
          fill
          unoptimized
          sizes="(min-width: 1024px) 290px, (min-width: 640px) 270px, 250px"
          className={
           item.fitMode === "contain"
            ? "object-contain p-3"
            : "object-cover contrast-[1.02]"
          }
         />
         <span
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/5 to-transparent"
         />
         <span className="absolute inset-x-0 bottom-0 p-3.5">
          <span className="block font-display text-[14px] font-semibold leading-[1.3] text-white sm:text-[15px]">
           {item.title.trim() || `Gallery photo ${pad2(index + 1)}`}
          </span>
          {item.description.trim() ? (
           <span className="mt-1 line-clamp-1 block text-[12px] text-white/80">
            {item.description}
           </span>
          ) : null}
         </span>
        </button>
       ))}
      </AssembleSection>
     </RevealSection>

     <RevealSection>
      <section
       id="pathways"
       aria-labelledby="pathways-heading"
       className="scroll-mt-20 border-b border-hairline bg-canvas"
      >
       <div className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
        <AssemblePlate direction="left" delay={0}>
         <h2 id="pathways-heading" className={SECTION_HEADING}>
          {settings.pathwaysTitle?.trim() || "Choose Your Path"}
         </h2>
        </AssemblePlate>

        <div className="relative mt-4 h-[2px] overflow-hidden">
         <AssembleSeam accent="#14294B" delay={90} />
         <AssembleSweep
          tone="light"
          delay={260}
          className="absolute inset-x-0 top-0"
         />
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
         <AssemblePlate
          direction="left"
          delay={140}
          brackets
          bracketTone="amber"
          className="flex"
         >
          <article className="flex h-full w-full flex-col rounded-2xl bg-navy p-5 text-canvas sm:p-6">
          <h3 className="font-display text-[18px] font-semibold leading-[1.2] tracking-[-0.015em] text-white sm:text-[20px]">
           {settings.pathwaysStudentTitle?.trim() || "For STEC Students"}
          </h3>
          <p className="mt-3 max-w-[46ch] text-[13.5px] leading-[1.55] text-canvas/80">
           {settings.pathwaysStudentText?.trim() ||
            "Every STEC student is a club member by default. Create your student account for workshops, CV clinics, class updates and a study library built around your batch."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
           <SmartLink
            href={heroPrimaryHref}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-[13px] font-semibold text-navy transition-colors hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
           >
            {heroPrimaryLabel} <span aria-hidden>→</span>
           </SmartLink>
           <SmartLink
            href={heroSecondaryHref}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-canvas/30 px-3.5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-canvas/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
           >
            {heroSecondaryLabel}
           </SmartLink>
          </div>
          </article>
         </AssemblePlate>

         <AssemblePlate
          direction="right"
          delay={220}
          brackets
          bracketTone="navy"
          className="flex"
         >
          <article className="flex h-full w-full flex-col rounded-2xl border border-hairline bg-surface p-5 text-ink sm:p-6">
          <h3 className="font-display text-[18px] font-semibold leading-[1.2] tracking-[-0.015em] text-navy sm:text-[20px]">
           {settings.pathwaysGuestTitle?.trim() || "For Industry & Guests"}
          </h3>
          <p className="mt-3 max-w-[46ch] text-[13.5px] leading-[1.55] text-ink-muted">
           {settings.pathwaysGuestText?.trim() ||
            "Mentor students, host a factory visit, or speak at a session. We would love to hear from you."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
           <a href="#contact" className={COMPACT_PRIMARY_BUTTON}>
            Contact the Club <span aria-hidden>→</span>
           </a>
           {contactEmail ? (
            <a
             href={`mailto:${contactEmail}`}
             className={COMPACT_SECONDARY_BUTTON}
            >
             Email the Club
            </a>
           ) : null}
          </div>
          <p className="mt-4 text-[12.5px] text-ink-secondary">
           Want to support the club?{" "}
           <Link
            href="/donate"
            className="font-medium text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
           >
            Donate
           </Link>
          </p>
          </article>
         </AssemblePlate>
        </div>
       </div>
      </section>
     </RevealSection>
    </main>
   ) : null}

   <div className="w-full">
    <div className="relative h-[2px] overflow-hidden bg-navy">
     <AssembleSeam accent="light" delay={0} />
     <AssembleSweep
      tone="dark"
      delay={160}
      className="absolute inset-x-0 top-0"
     />
    </div>
    <AssemblePlate direction="bottom" delay={80} className="w-full">
     <Footer settings={settings} />
    </AssemblePlate>
   </div>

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

function RevealSection({ children }: { children: React.ReactNode }) {
 return <>{children}</>;
}
