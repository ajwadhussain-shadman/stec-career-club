"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DrivePreviewModal } from "@/components/admin/DrivePreviewModal";
import { useToast } from "@/components/admin/Toast";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { departmentLabel, portalApiPath } from "@/lib/portal";
import type { PortalResource, PortalResourcesResponse } from "@/types/portal";
import {
 PORTAL_CARD,
 PORTAL_LABEL,
 PORTAL_PRIMARY_BUTTON,
 PORTAL_SECONDARY_BUTTON,
 PortalBadge,
 PortalEmpty,
 PortalError,
 PortalPageHeading,
} from "./PortalUi";

const EXAM_TYPE_LABEL: Record<string, string> = {
 TERM_TEST: "Term Test",
 MID: "Midterm",
 FINAL: "Final",
 QUIZ: "Quiz",
 LAB_FINAL: "Lab Final",
 OTHER: "Other",
};

export function PortalResourcesPage() {
 const { toast } = useToast();
 const [data, setData] = useState<PortalResourcesResponse | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const [draftQuery, setDraftQuery] = useState("");
 const [query, setQuery] = useState("");
 const [kind, setKind] = useState("");
 const [levelTerm, setLevelTerm] = useState("");

 const [preview, setPreview] = useState<PortalResource | null>(null);
 const [reportTarget, setReportTarget] = useState<PortalResource | null>(null);
 const [reporting, setReporting] = useState(false);

 const fetchResources = useCallback(async () => {
  try {
   const params = new URLSearchParams();
   if (query.trim()) params.set("q", query.trim());
   if (kind) params.set("kind", kind);
   if (levelTerm) params.set("levelTerm", levelTerm);
   const search = params.toString();
   const response = await api.get<PortalResourcesResponse>(
    portalApiPath(`/portal/resources${search ? `?${search}` : ""}`),
   );
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null as PortalResourcesResponse | null, error: errorMessage(cause) };
  }
 }, [query, kind, levelTerm]);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   const result = await fetchResources();
   if (!active) return;
   if (result.response) {
    setData(result.response);
    setError(null);
   } else {
    setError(result.error);
   }
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [fetchResources]);

 async function retry() {
  setLoading(true);
  setError(null);
  const result = await fetchResources();
  if (result.response) {
   setData(result.response);
   setError(null);
  } else {
   setError(result.error);
  }
  setLoading(false);
 }

 function applySearch(event: FormEvent) {
  event.preventDefault();
  setQuery(draftQuery.trim());
 }

 function clearFilters() {
  setDraftQuery("");
  setQuery("");
  setKind("");
  setLevelTerm("");
 }

 async function confirmReport() {
  if (!reportTarget || reporting) return;
  setReporting(true);
  try {
   const response = await api.post<{ brokenReportCount: number; alreadyReported: boolean }>(
    `/portal/resources/${reportTarget.id}/report-broken`,
    {},
   );
   const targetId = reportTarget.id;
   setData((previous) =>
    previous
     ? {
        ...previous,
        items: previous.items.map((item) =>
         item.id === targetId
          ? {
             ...item,
             needsCheck: true,
             brokenReportCount:
              typeof response.brokenReportCount === "number"
               ? response.brokenReportCount
               : item.brokenReportCount + 1,
            }
          : item,
        ),
       }
     : previous,
   );
   setReportTarget(null);
   toast("Reported. Your CR and Admin will check this link.", "success");
  } catch (cause) {
   setReportTarget(null);
   toast(errorMessage(cause), "error");
  } finally {
   setReporting(false);
  }
 }

 const availableLevelTerms = data?.availableLevelTerms ?? [];
 const items = data?.items ?? [];
 const hasFilters = Boolean(query.trim() || kind || levelTerm);

 return (
  <div className="space-y-5">
   <PortalPageHeading
    title="Notes & Past Questions"
    description="Study notes and previous exam questions shared by your CR and Admin. Links open in Google Drive, so nothing is stored on this website."
   />

   <form
    onSubmit={applySearch}
    className="grid gap-3 rounded-2xl border border-hairline bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
   >
    <label className="lg:col-span-5">
     <span className={PORTAL_LABEL}>Search by title or course</span>
     <input
      value={draftQuery}
      onChange={(e) => setDraftQuery(e.target.value)}
      maxLength={120}
      placeholder="Example: Yarn Manufacturing or YE 101"
      className="w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 transition-colors focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15"
     />
    </label>
    <label className="lg:col-span-3">
     <span className={PORTAL_LABEL}>Show</span>
     <select
      value={kind}
      onChange={(e) => setKind(e.target.value)}
      className="w-full appearance-auto rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15"
     >
      <option value="">All resources</option>
      <option value="NOTE">Lecture Notes</option>
      <option value="QUESTION">Past Questions</option>
     </select>
    </label>
    <label className="lg:col-span-2">
     <span className={PORTAL_LABEL}>Level &amp; Term</span>
     <select
      value={levelTerm}
      onChange={(e) => setLevelTerm(e.target.value)}
      className="w-full appearance-auto rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15"
     >
      <option value="">All levels</option>
      {availableLevelTerms.map((term) => (
       <option key={term} value={term}>
        {term}
       </option>
      ))}
     </select>
    </label>
    <div className="flex flex-wrap gap-2 lg:col-span-2">
     <button type="submit" className={cn(PORTAL_PRIMARY_BUTTON, "flex-1")}>
      Search
     </button>
     {hasFilters ? (
      <button type="button" onClick={clearFilters} className={PORTAL_SECONDARY_BUTTON}>
       Clear
      </button>
     ) : null}
    </div>
   </form>

   {error && data ? (
    <p role="alert" className="rounded-lg bg-claret/10 px-3.5 py-2.5 text-[13px] leading-6 text-claret">
     {error}
    </p>
   ) : null}

   {loading && !data ? (
    <div className="space-y-3" aria-busy="true" aria-label="Loading study resources">
     {[0, 1, 2].map((item) => (
      <div key={item} className="h-36 animate-pulse rounded-2xl bg-surface" />
     ))}
    </div>
   ) : error && !data ? (
    <PortalError message={error} onRetry={() => void retry()} />
   ) : loading ? (
    <div className="space-y-3" aria-busy="true" aria-label="Updating study resources">
     {[0, 1, 2].map((item) => (
      <div key={item} className="h-36 animate-pulse rounded-2xl bg-surface" />
     ))}
    </div>
   ) : items.length === 0 ? (
    <PortalEmpty
     title={hasFilters ? "No resources match these filters" : "No study resources yet"}
    >
     <p>
      {hasFilters
       ? "Try a different search word or clear the filters to see everything shared with your batch."
       : "When your CR or Admin shares lecture notes or past questions for your batch, they will appear here."}
     </p>
     {hasFilters ? (
      <button type="button" onClick={clearFilters} className={cn(PORTAL_SECONDARY_BUTTON, "mt-4")}>
       Clear Filters
      </button>
     ) : null}
    </PortalEmpty>
   ) : (
    <>
     <p className="text-xs text-ink-muted">
      Showing {items.length} resource{items.length === 1 ? "" : "s"}
     </p>
     <div className="space-y-3">
      {items.map((item) => {
       const meta = [
        departmentLabel(item.department),
        item.levelTerm,
        item.examType ? EXAM_TYPE_LABEL[item.examType] ?? item.examType : "",
        item.examYear ? String(item.examYear) : "",
        item.batchLabel.trim(),
       ]
        .filter(Boolean)
        .join(" — ");
       return (
        <article key={item.id} className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
         <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
           <div className="flex flex-wrap items-center gap-2">
            <PortalBadge
             label={item.kind === "NOTE" ? "Lecture Note" : "Past Question"}
             tone={item.kind === "NOTE" ? "bg-accent-soft text-navy" : "bg-amber-50 text-amber-800"}
            />
            {item.needsCheck ? (
             <PortalBadge label="Needs New Link" tone="bg-claret/10 text-claret" />
            ) : null}
           </div>
           <h2 className="mt-2 font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-ink">
            {item.title}
           </h2>
           <p className="mt-1 text-[13px] font-medium text-ink-secondary">
            {item.courseCode} — {item.courseTitle}
           </p>
           <p className="mt-1 text-xs leading-5 text-ink-muted">{meta}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
           <button
            type="button"
            onClick={() => setPreview(item)}
            className={PORTAL_PRIMARY_BUTTON}
           >
            Preview
           </button>
           <button
            type="button"
            onClick={() => setReportTarget(item)}
            className={PORTAL_SECONDARY_BUTTON}
           >
            Report Broken Link
           </button>
          </div>
         </div>
         {item.description.trim() ? (
          <p className="mt-3 max-w-[76ch] whitespace-pre-line text-[13px] leading-6 text-ink-secondary">
           {item.description}
          </p>
         ) : null}
        </article>
       );
      })}
     </div>
    </>
   )}

   <DrivePreviewModal
    open={preview !== null}
    resource={preview}
    onClose={() => setPreview(null)}
   />

   <ConfirmDialog
    open={reportTarget !== null}
    title="Report this link as broken?"
    message={
     reportTarget
      ? `Tell your CR and Admin that "${reportTarget.title}" does not open or needs a new link? They will check it and replace it if needed.`
      : ""
    }
    confirmLabel="Report Broken Link"
    busy={reporting}
    onCancel={() => {
     if (!reporting) setReportTarget(null);
    }}
    onConfirm={() => void confirmReport()}
   />
  </div>
 );
}
