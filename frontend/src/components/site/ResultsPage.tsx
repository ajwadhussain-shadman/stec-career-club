"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
 COMPACT_FILTER_ACTIVE,
 COMPACT_FILTER_BUTTON,
 COMPACT_FILTER_INACTIVE,
 PAGE_CONTAINER,
 SECTION_HEADING,
 SECTION_PADDING,
 SECTION_SUBTITLE,
} from "@/config/site";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { DepartmentBadge } from "@/components/TextileMarks";
import {
 RESULT_DEPARTMENT_OPTIONS,
 resultDepartmentLabel,
} from "@/lib/results";
import type {
 ResultDepartment,
 TopResult,
 TopResultsResponse,
} from "@/types/results";
import { Lightbox } from "./Lightbox";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { PhotoPlaceholder } from "./PhotoPlaceholder";
import {
 TopResultCard,
 topResultLightboxItems,
} from "./TopResultCard";
import type { SiteContent } from "@/types/cms";

export function ResultsPage() {
 const [settings, setSettings] = useState<SiteContent | null>(null);
 const [results, setResults] = useState<TopResult[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [filter, setFilter] = useState<"ALL" | ResultDepartment>("ALL");
 const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

 const load = useCallback(async () => {
  const [siteContent, response] = await Promise.all([
   api.get<SiteContent>("/public/site-content").catch(() => null),
   api.get<TopResultsResponse>("/public/top-results"),
  ]);
  return { siteContent, items: response.items ?? [] };
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const result = await load();
    if (!active) return;
    setSettings(result.siteContent);
    setResults(result.items);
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
   setResults(result.items);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setLoading(false);
  }
 }, [load]);

 const filtered = useMemo(
  () =>
   filter === "ALL"
    ? results
    : results.filter((item) => item.department === filter),
  [results, filter],
 );

 const lightboxItems = useMemo(
  () => topResultLightboxItems(filtered),
  [filtered],
 );

 function openCard(result: TopResult) {
  const index = lightboxItems.findIndex((item) => item.id === result.id);
  if (index >= 0) setLightboxIndex(index);
 }

 return (
  <div className="flex min-h-screen flex-col overflow-x-clip bg-canvas-alt">
   <Navbar />
   <main className="flex-1">
    <section className="border-b border-hairline bg-canvas-alt">
     <div className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
      <p className="text-[12.5px] font-medium text-ink-muted">Career Club STEC</p>
      <h1 className={cn(SECTION_HEADING, "mt-2 max-w-[22ch] text-balance")}>
       Department Top Results
      </h1>
      <p className={cn(SECTION_SUBTITLE, "mt-2.5")}>
       Celebrating standout semester performances across our four textile
       engineering departments.
      </p>
     </div>
    </section>

    <section className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
     {loading ? (
      <div
       className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4"
       aria-busy="true"
       aria-label="Loading top results"
      >
       {[0, 1, 2, 3].map((item) => (
        <div key={item} className="h-64 rounded-2xl bg-surface" />
       ))}
      </div>
     ) : error ? (
      <div className="rounded-2xl border border-hairline bg-canvas p-5 sm:p-6">
       <p role="alert" className="text-[13.5px] leading-[1.55] text-ink-muted">
        Could not load top results right now. {error}
       </p>
       <button
        type="button"
        onClick={() => void retry()}
        className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-line-strong bg-canvas px-3.5 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-navy hover:text-navy"
       >
        Try Again
       </button>
      </div>
     ) : results.length === 0 ? (
      <PhotoPlaceholder
       label="Top results coming soon"
       note="Department top results will appear here once posted by CRs or Admins."
       className="mx-auto min-h-[220px] w-full max-w-2xl rounded-md"
      />
     ) : (
      <>
       <div className="flex flex-col gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div
         role="group"
         aria-label="Filter top results by department"
         className="flex flex-wrap items-center gap-1.5"
        >
         {RESULT_DEPARTMENT_OPTIONS.map((option) => (
          <button
           key={option.value}
           type="button"
           aria-pressed={filter === option.value}
           onClick={() => setFilter(option.value)}
           className={cn(
            COMPACT_FILTER_BUTTON,
            "gap-1.5",
            filter === option.value
             ? COMPACT_FILTER_ACTIVE
             : COMPACT_FILTER_INACTIVE,
           )}
          >
           <DepartmentBadge department={option.value} size={16} />
           {option.label}
          </button>
         ))}
        </div>
        <p className="text-[12.5px] text-ink-muted tabular-nums">
         {filtered.length} {filtered.length === 1 ? "result" : "results"}
        </p>
       </div>

       {filtered.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-line-strong bg-canvas px-5 py-8 text-center">
         <p className="text-[13.5px] leading-[1.55] text-ink-muted">
          No top results posted for {resultDepartmentLabel(filter)} yet.
         </p>
         <button
          type="button"
          onClick={() => setFilter("ALL")}
          className="mt-3 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
         >
          Show all departments
         </button>
        </div>
       ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
         {filtered.map((result) => (
          <TopResultCard
           key={result.id}
           result={result}
           onOpen={openCard}
           className="w-full"
          />
         ))}
        </div>
       )}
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
