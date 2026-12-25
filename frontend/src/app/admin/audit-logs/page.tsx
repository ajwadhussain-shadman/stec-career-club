"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button, INPUT_CLASS, MICRO_LABEL, Notice } from "@/components/admin/ui";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaDateTime } from "@/lib/dhakaTime";
import type { AuditEntry, Paginated } from "@/types/admin";

interface Filters { actorId: string; cohortId: string; action: string; fromDate: string; toDate: string }
const EMPTY: Filters = { actorId: "", cohortId: "", action: "", fromDate: "", toDate: "" };

export default function AdminAuditLogsPage() {
 const [items, setItems] = useState<AuditEntry[]>([]);
 const [draft, setDraft] = useState<Filters>(EMPTY);
 const [filters, setFilters] = useState<Filters>(EMPTY);
 const [page, setPage] = useState(1);
 const [totalPages, setTotalPages] = useState(1);
 const [total, setTotal] = useState(0);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (filters.actorId.trim()) params.set("actorId", filters.actorId.trim());
    if (filters.cohortId.trim()) params.set("cohortId", filters.cohortId.trim());
    if (filters.action.trim()) params.set("action", filters.action.trim());
    if (filters.fromDate) params.set("fromDate", new Date(filters.fromDate).toISOString());
    if (filters.toDate) params.set("toDate", new Date(`${filters.toDate}T23:59:59`).toISOString());
    const response = await api.get<Paginated<AuditEntry>>(`/admin/audit-logs?${params.toString()}`);
    if (!active) return;
    setItems(response.items);
    setTotal(response.pagination.total);
    setTotalPages(response.pagination.totalPages);
    setError(null);
   } catch (cause) {
    if (active) setError(errorMessage(cause));
   } finally {
    if (active) setLoading(false);
   }
  })();
  return () => { active = false; };
 }, [page, filters]);

 function apply(event: FormEvent) {
  event.preventDefault();
  setPage(1);
  setFilters(draft);
  setLoading(true);
 }

 function reset() {
  setDraft(EMPTY);
  setFilters(EMPTY);
  setPage(1);
  setLoading(true);
 }

 return (
  <div className="space-y-5">
   <div>
    <p className={MICRO_LABEL}>Activity History</p>
    <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">Activity History</h1>
    <p className="mt-1 max-w-[75ch] text-[13px] leading-6 text-ink-secondary">A record of who made changes and when, newest first. Entries are read-only and can&apos;t be edited or deleted.</p>
   </div>

   <form onSubmit={apply} className="grid gap-3 border border-hairline bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
    <label><span className={cn(MICRO_LABEL, "mb-1.5 block")}>User ID</span><input value={draft.actorId} onChange={(e) => setDraft({ ...draft, actorId: e.target.value })} placeholder="Paste a user ID" className={INPUT_CLASS} /></label>
    <label><span className={cn(MICRO_LABEL, "mb-1.5 block")}>Batch ID</span><input value={draft.cohortId} onChange={(e) => setDraft({ ...draft, cohortId: e.target.value })} placeholder="Paste a batch ID" className={INPUT_CLASS} /></label>
    <label><span className={cn(MICRO_LABEL, "mb-1.5 block")}>Action Type</span><input value={draft.action} onChange={(e) => setDraft({ ...draft, action: e.target.value })} placeholder="Example: EVENT or CR_HANDOVER" className={INPUT_CLASS} /></label>
    <label><span className={cn(MICRO_LABEL, "mb-1.5 block")}>From Date</span><input type="date" value={draft.fromDate} onChange={(e) => setDraft({ ...draft, fromDate: e.target.value })} className={INPUT_CLASS} /></label>
    <label><span className={cn(MICRO_LABEL, "mb-1.5 block")}>To Date</span><input type="date" value={draft.toDate} onChange={(e) => setDraft({ ...draft, toDate: e.target.value })} className={INPUT_CLASS} /></label>
    <div className="flex items-center gap-2">
     <Button type="submit" variant="primary" size="sm">Apply Filters</Button>
     <Button variant="ghost" size="sm" onClick={reset}>Reset</Button>
    </div>
   </form>

   {error ? <Notice tone="error">{error}</Notice> : null}

   <div className="overflow-x-auto border border-hairline bg-canvas">
    {loading ? (
     <div className="space-y-2 p-4" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-10 animate-pulse bg-surface/60" />)}</div>
    ) : items.length === 0 ? (
     <div className="arch-grid px-6 py-14 text-center">
      <p className={MICRO_LABEL}>No activity matches these filters</p>
      <p className="mx-auto mt-2 max-w-[44ch] text-sm leading-6 text-ink-secondary">Try clearing the dates or action type, then click Apply Filters.</p>
     </div>
    ) : (
     <table className="w-full min-w-[1050px] border-collapse text-left text-[13px]">
      <thead>
       <tr className="border-b border-hairline bg-canvas-alt">
        {["When (Bangladesh Time)", "Action", "Who Did It", "Item", "Batch", "What Happened"].map((heading) => (
         <th key={heading} className="px-4 py-2.5 text-[11px] font-medium text-ink-muted">{heading}</th>
        ))}
       </tr>
      </thead>
      <tbody>
       {items.map((entry) => (
        <tr key={entry.id} className="border-b border-hairline align-top last:border-b-0">
         <td className="whitespace-nowrap px-4 py-3 tabular-nums text-ink-muted">{formatDhakaDateTime(entry.createdAt)}</td>
         <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink">{entry.action}</td>
         <td className="px-4 py-3 text-xs text-ink-secondary"><span className="block font-mono">{entry.actorId}</span><span className="text-ink-muted">{entry.actorRole}</span></td>
         <td className="px-4 py-3 text-xs text-ink-secondary"><span className="block">{entry.targetEntity}</span><span className="font-mono text-ink-muted">{entry.targetId || "—"}</span></td>
         <td className="px-4 py-3 font-mono text-xs text-ink-muted">{entry.targetCohortId || "—"}</td>
         <td className="max-w-[380px] px-4 py-3 leading-6 text-ink-secondary">{entry.summary}</td>
        </tr>
       ))}
      </tbody>
     </table>
    )}
   </div>

   {totalPages > 1 ? (
    <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
     <Button variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => { setPage((p) => Math.max(1, p - 1)); setLoading(true); }}>← Previous Page</Button>
     <span className="tabular-nums">Page {page} of {totalPages} — {total} entries</span>
     <Button variant="secondary" size="sm" disabled={page >= totalPages || loading} onClick={() => { setPage((p) => Math.min(totalPages, p + 1)); setLoading(true); }}>Next Page →</Button>
    </div>
   ) : null}
  </div>
 );
}
