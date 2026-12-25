"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import {
 RESULT_DEPARTMENT_OPTIONS,
 resultDepartmentLabel,
} from "@/lib/results";
import type { ResultDepartment, TopResult, TopResultsResponse } from "@/types/results";
import { Lightbox } from "./Lightbox";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

const SECTION_PAD = "mx-auto w-full max-w-6xl px-5 sm:px-8";

function ResultCard({
 result,
 onOpen,
}: {
 result: TopResult;
 onOpen: (result: TopResult) => void;
}) {
 if (result.entryType === "RESULT_CARD") {
  const meta = [resultDepartmentLabel(result.department), result.batchLabel.trim(), result.levelTerm.trim()]
   .filter(Boolean)
   .join(" — ");
  return (
   <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas">
    <button
     type="button"
     onClick={() => onOpen(result)}
     className="group relative block aspect-[4/5] w-full overflow-hidden border-b border-hairline bg-surface text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy"
     aria-label={`View result card: ${result.title || "Top result"}`}
    >
     {result.photo ? (
      <Image
       src={result.photo.urls.card}
       alt={result.photo.altText || result.title || "Top result card"}
       fill
       unoptimized
       sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
       className="object-contain p-2"
      />
     ) : (
      <PhotoPlaceholder label="Result card" bordered={false} className="absolute inset-0" />
     )}
    </button>
    <div className="flex flex-1 flex-col p-5">
     {result.rankLabel.trim() ? (
      <span className="mb-2 inline-flex w-fit rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
       {result.rankLabel.trim()}
      </span>
     ) : null}
     <h3 className="font-display text-xl font-semibold leading-[1.18] tracking-[-0.02em] text-ink">
      {result.title || "Top Result"}
     </h3>
     {meta ? <p className="mt-2 text-xs leading-5 text-ink-muted">{meta}</p> : null}
     {result.note.trim() ? (
      <p className="mt-3 line-clamp-3 text-sm leading-6 text-ink-muted">{result.note.trim()}</p>
     ) : null}
    </div>
   </article>
  );
 }

 const badge = [result.rankLabel.trim(), result.levelTerm.trim()].filter(Boolean).join(" — ");
 const meta = [resultDepartmentLabel(result.department), result.batchLabel.trim()]
  .filter(Boolean)
  .join(" — ");

 return (
  <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas">
   {result.photo ? (
    <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-hairline bg-surface">
     <Image
      src={result.photo.urls.card}
      alt={result.photo.altText || result.studentName || "Top student"}
      fill
      unoptimized
      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
      className="object-cover"
     />
    </div>
   ) : null}
   <div className="flex flex-1 flex-col p-5 sm:p-6">
    <div className="flex flex-wrap items-center gap-2">
     {badge ? (
      <span className="rounded-md bg-accent-soft px-2.5 py-1 text-xs font-medium text-navy">
       {badge}
      </span>
     ) : null}
    </div>
    <h3 className="mt-3 font-display text-xl font-semibold leading-[1.18] tracking-[-0.02em] text-ink sm:text-2xl">
     {result.studentName || "Top Student"}
    </h3>
    {meta ? <p className="mt-1.5 text-sm text-ink-secondary">{meta}</p> : null}
    {result.gpa.trim() ? (
     <p className="mt-4 flex items-baseline gap-2">
      <span className="text-xs font-medium text-ink-muted">GPA / CGPA</span>
      <span className="font-display text-2xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
       {result.gpa}
      </span>
     </p>
    ) : null}
    {result.note.trim() ? (
     <p className="mt-3 text-sm leading-6 text-ink-muted">{result.note.trim()}</p>
    ) : null}
   </div>
  </article>
 );
}

export function DepartmentTopResults() {
 const { data: session } = authClient.useSession();
 const [results, setResults] = useState<TopResult[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [filter, setFilter] = useState<"ALL" | ResultDepartment>("ALL");
 const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

 const load = useCallback(async () => {
  try {
   const response = await api.get<TopResultsResponse>("/public/top-results");
   return { items: response.items ?? [], error: null as string | null };
  } catch (cause) {
   return { items: [] as TopResult[], error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await load();
   if (!active) return;
   setResults(result.items);
   setError(result.error);
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [load]);

 const filtered = useMemo(
  () => (filter === "ALL" ? results : results.filter((item) => item.department === filter)),
  [results, filter],
 );

 const lightboxItems = useMemo(
  () =>
   filtered
    .filter((item) => item.entryType === "RESULT_CARD" && item.photo)
    .map((item) => ({
     id: item.id,
     src: item.photo!.urls.banner,
     title: item.title || "Top Result",
     caption: [resultDepartmentLabel(item.department), item.batchLabel, item.levelTerm]
      .filter(Boolean)
      .join(" — "),
     alt: item.photo!.altText || item.title || "Top result card",
    })),
  [filtered],
 );

 function openCard(result: TopResult) {
  const index = lightboxItems.findIndex((item) => item.id === result.id);
  if (index >= 0) setLightboxIndex(index);
 }

 const user = session?.user as
  | (NonNullable<typeof session>["user"] & { role?: string; status?: string })
  | undefined;
 const canManage =
  user?.status === "APPROVED" && (user.role === "ADMIN" || user.role === "CR");
 const manageHref = user?.role === "ADMIN" ? "/admin/results" : "/cr/results";

 return (
  <section
   id="results"
   className="scroll-mt-24 border-b border-hairline bg-canvas"
  >
   <div className={cn(SECTION_PAD, "py-16 lg:py-24")}>
    <div className="max-w-2xl">
     <h2 className="text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
      Department Top Results
     </h2>
     <p className="mt-4 max-w-[62ch] text-[15px] leading-7 text-ink-muted">
      Celebrating standout semester performances across our four textile
      engineering departments.
     </p>
    </div>

    {results.length > 0 ? (
     <div
      role="group"
      aria-label="Filter top results by department"
      className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-hairline"
     >
      {RESULT_DEPARTMENT_OPTIONS.map((option) => (
       <button
        key={option.value}
        type="button"
        aria-pressed={filter === option.value}
        onClick={() => setFilter(option.value)}
        className={cn(
         "-mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy",
         filter === option.value
          ? "border-navy text-ink"
          : "border-transparent text-ink-muted hover:text-navy",
        )}
       >
        {option.label}
       </button>
      ))}
     </div>
    ) : null}

    {loading ? (
     <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading top results">
      {[0, 1, 2].map((index) => (
       <div key={index} className="h-72 rounded-2xl bg-surface" />
      ))}
     </div>
    ) : error ? (
     <div className="mt-8 rounded-2xl border border-hairline bg-canvas-alt p-6">
      <p role="alert" className="text-sm leading-6 text-ink-muted">
       Could not load top results right now. {error}
      </p>
      <button
       type="button"
       onClick={() => {
        setLoading(true);
        setError(null);
        void load().then((result) => {
         setResults(result.items);
         setError(result.error);
         setLoading(false);
        });
       }}
       className="mt-4 inline-flex items-center justify-center rounded-lg border border-line-strong bg-canvas px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy"
      >
       Try Again
      </button>
     </div>
    ) : results.length === 0 ? (
     <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-dashed border-line-strong bg-canvas-alt px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
      <p className="max-w-[56ch] text-sm leading-6 text-ink-muted">
       Department top results will appear here once posted by CRs or Admins.
      </p>
      {canManage ? (
       <Link
        href={manageHref}
        className="w-fit shrink-0 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
       >
        Post Top Results →
       </Link>
      ) : null}
     </div>
    ) : filtered.length === 0 ? (
     <div className="mt-8 rounded-2xl border border-dashed border-line-strong bg-canvas-alt px-6 py-10 text-center">
      <p className="text-sm leading-6 text-ink-muted">
       No top results posted for this department yet.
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
     <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {filtered.map((result) => (
       <ResultCard key={result.id} result={result} onOpen={openCard} />
      ))}
     </div>
    )}
   </div>

   {lightboxIndex !== null && lightboxItems[lightboxIndex] ? (
    <Lightbox
     items={lightboxItems}
     index={lightboxIndex}
     onClose={() => setLightboxIndex(null)}
     onIndexChange={setLightboxIndex}
    />
   ) : null}
  </section>
 );
}
