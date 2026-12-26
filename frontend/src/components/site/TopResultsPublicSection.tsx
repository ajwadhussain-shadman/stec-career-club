"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AssembleSection } from "@/components/SuitAssemble";
import {
 COMPACT_FILTER_ACTIVE,
 COMPACT_FILTER_BUTTON,
 COMPACT_FILTER_INACTIVE,
} from "@/config/site";
import { DepartmentBadge } from "@/components/TextileMarks";
import { api, errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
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
import { PhotoPlaceholder } from "./PhotoPlaceholder";
import {
 TopResultCard,
 topResultLightboxItems,
} from "./TopResultCard";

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

 const user = session?.user as
  | (NonNullable<typeof session>["user"] & { role?: string; status?: string })
  | undefined;
 const canManage =
  user?.status === "APPROVED" && (user.role === "ADMIN" || user.role === "CR");
 const manageHref = user?.role === "ADMIN" ? "/admin/results" : "/cr/results";

 const filters =
  results.length > 0 ? (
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
  ) : null;

 const emptyState = loading ? (
  <div
   className="flex flex-nowrap gap-4 overflow-hidden sm:gap-5"
   aria-busy="true"
   aria-label="Loading top results"
  >
   {[0, 1, 2].map((index) => (
    <div
     key={index}
     className="h-64 w-[230px] shrink-0 rounded-2xl bg-surface sm:w-[250px] lg:w-[260px]"
    />
   ))}
  </div>
 ) : error ? (
  <div className="flex flex-col gap-3 rounded-2xl border border-hairline bg-canvas-alt px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
   <p role="alert" className="max-w-[54ch] text-[13.5px] leading-[1.55] text-ink-muted">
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
    className="inline-flex h-9 w-fit shrink-0 items-center justify-center rounded-lg border border-line-strong bg-canvas px-3.5 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-navy hover:text-navy"
   >
    Try Again
   </button>
  </div>
 ) : results.length === 0 ? (
  <div className="flex flex-col gap-3">
   <PhotoPlaceholder
    label="Top result coming soon"
    note="Department top results will appear here once posted by CRs or Admins."
    className="min-h-[168px] w-full rounded-md"
   />
   {canManage ? (
    <Link
     href={manageHref}
     className="w-fit shrink-0 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
    >
     Post Top Results →
    </Link>
   ) : null}
  </div>
 ) : (
  <div className="rounded-2xl border border-dashed border-line-strong bg-canvas-alt px-5 py-5 text-center">
   <p className="text-[13.5px] leading-[1.55] text-ink-muted">
    No top results posted for {resultDepartmentLabel(filter)} yet.
   </p>
   <button
    type="button"
    onClick={() => setFilter("ALL")}
    className="mt-2 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
   >
    Show all departments
   </button>
  </div>
 );

 return (
  <>
   <AssembleSection
    id="results"
    title="Department Top Results"
    subtitle="Celebrating standout semester performances across our four textile engineering departments."
    seeAllHref="/results"
    filters={filters}
    itemCount={loading || error ? 0 : filtered.length}
    empty={emptyState}
   >
    {filtered.map((result) => (
     <TopResultCard
      key={result.id}
      result={result}
      onOpen={openCard}
      className="w-[230px] shrink-0 sm:w-[250px] lg:w-[260px]"
     />
    ))}
   </AssembleSection>

   {lightboxIndex !== null && lightboxItems[lightboxIndex] ? (
    <Lightbox
     items={lightboxItems}
     index={lightboxIndex}
     onClose={() => setLightboxIndex(null)}
     onIndexChange={setLightboxIndex}
    />
   ) : null}
  </>
 );
}
