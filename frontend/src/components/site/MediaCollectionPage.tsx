"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
 PAGE_CONTAINER,
 SECTION_HEADING,
 SECTION_PADDING,
 SECTION_SUBTITLE,
} from "@/config/site";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { LightboxItem, MediaItem, SiteContent } from "@/types/cms";
import { Footer } from "./Footer";
import { Lightbox } from "./Lightbox";
import { Navbar } from "./Navbar";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

export function MediaCollectionPage({
 kind,
}: {
 kind: "campus" | "gallery";
}) {
 const [settings, setSettings] = useState<SiteContent | null>(null);
 const [items, setItems] = useState<MediaItem[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

 const load = useCallback(async () => {
  const [siteContent, response] = await Promise.all([
   api.get<SiteContent>("/public/site-content").catch(() => null),
   api.get<{ items: MediaItem[] }>(`/public/media?section=${kind}`),
  ]);
  return { siteContent, items: response.items ?? [] };
 }, [kind]);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const result = await load();
    if (!active) return;
    setSettings(result.siteContent);
    setItems(result.items);
    setError(null);
   } catch (cause) {
    if (!active) return;
    setError(errorMessage(cause));
   } finally {
    if (active) setLoading(false);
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
   const result = await load();
   setSettings(result.siteContent);
   setItems(result.items);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setLoading(false);
  }
 }, [load]);

 const copy =
  kind === "campus"
   ? {
      eyebrow: "Career Club STEC (CCS)",
      title: settings?.campusTitle?.trim() || "Campus at STEC",
      description:
       settings?.campusDescription?.trim() ||
       "Classrooms, labs and shared spaces at Sylhet Textile Engineering College, South Surma, Sylhet.",
      emptyTitle: "No campus photos yet",
      emptyText:
       "Campus photos will appear here once added in the admin panel.",
      fallbackLabel: "Campus photo",
     }
   : {
      eyebrow: "Photo Gallery",
      title: settings?.galleryTitle?.trim() || "Moments at Career Club STEC (CCS)",
      description:
       settings?.galleryDescription?.trim() ||
       "Seminars, workshops, campus moments and student-led events from Career Club STEC (CCS).",
      emptyTitle: "No gallery photos yet",
      emptyText:
       "Club photos will appear here as the first workshops and campus moments happen.",
      fallbackLabel: "Gallery photo",
     };

 const lightboxItems = useMemo<LightboxItem[]>(
  () =>
   items.map((item, index) => ({
    id: item.id,
    src: item.urls.banner,
    title: item.title.trim() || `${copy.fallbackLabel} ${index + 1}`,
    caption: item.description.trim() || item.altText.trim(),
    alt:
     item.altText.trim() ||
     item.title.trim() ||
     `${copy.fallbackLabel} ${index + 1}`,
   })),
  [items, copy.fallbackLabel],
 );

 return (
  <div className="flex min-h-screen flex-col overflow-x-clip bg-canvas-alt">
   <Navbar />
   <main className="flex-1">
    <section className="border-b border-hairline bg-canvas-alt">
     <div className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
      <p className="text-[12.5px] font-medium text-ink-muted">{copy.eyebrow}</p>
      <h1 className={cn(SECTION_HEADING, "mt-2 max-w-[22ch] text-balance")}>
       {copy.title}
      </h1>
      <p className={cn(SECTION_SUBTITLE, "mt-2.5")}>{copy.description}</p>
     </div>
    </section>

    <section className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
     {loading ? (
      <div
       className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4"
       aria-busy="true"
       aria-label={`Loading ${copy.eyebrow}`}
      >
       {[0, 1, 2, 3].map((item) => (
        <div key={item} className="aspect-[4/3] rounded-2xl bg-surface" />
       ))}
      </div>
     ) : error ? (
      <div className="rounded-2xl border border-hairline bg-canvas p-5 sm:p-6">
       <p role="alert" className="text-[13.5px] leading-[1.55] text-ink-muted">
        Could not load photos right now. {error}
       </p>
       <button
        type="button"
        onClick={() => void retry()}
        className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-line-strong bg-canvas px-3.5 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-navy hover:text-navy"
       >
        Try Again
       </button>
      </div>
     ) : items.length === 0 ? (
      <PhotoPlaceholder
       label={copy.emptyTitle}
       note={copy.emptyText}
       className="mx-auto min-h-[220px] w-full max-w-xl rounded-md"
      />
     ) : (
      <>
       <p className="mb-4 text-[12.5px] text-ink-muted tabular-nums">
        {items.length} {items.length === 1 ? "photo" : "photos"}
       </p>
       <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item, index) => (
         <button
          key={item.id}
          type="button"
          onClick={() => setLightboxIndex(index)}
          className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas text-left transition-colors hover:border-navy/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
         >
          <span
           className={cn(
            "relative block aspect-[4/3] w-full overflow-hidden border-b border-hairline",
            item.fitMode === "contain"
             ? "bg-gradient-to-b from-surface to-ink/10"
             : "bg-surface",
           )}
          >
           <Image
            src={item.urls.card}
            alt={
             item.altText ||
             item.title ||
             `${copy.fallbackLabel} ${index + 1}`
            }
            fill
            unoptimized
            sizes="(min-width: 1280px) 280px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className={
             item.fitMode === "contain"
              ? "object-contain p-3"
              : "object-cover contrast-[1.02]"
            }
           />
          </span>
          <span className="flex flex-1 flex-col p-3.5">
           <span className="font-display text-[14px] font-semibold leading-[1.3] text-ink sm:text-[15px]">
            {item.title.trim() || `${copy.fallbackLabel} ${index + 1}`}
           </span>
           {item.description.trim() ? (
            <span className="mt-1.5 line-clamp-2 text-[12.5px] leading-[1.5] text-ink-muted sm:text-[13px]">
             {item.description}
            </span>
           ) : null}
          </span>
         </button>
        ))}
       </div>
      </>
     )}
    </section>
   </main>
   <Footer settings={settings} />
   {lightboxIndex !== null && lightboxItems[lightboxIndex] ? (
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
