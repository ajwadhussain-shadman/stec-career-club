"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, INPUT_CLASS, MICRO_LABEL, Notice } from "../ui";
import { useToast } from "../Toast";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaDateTime } from "@/lib/dhakaTime";
import type { AdminContactMessage, Paginated } from "@/types/admin";

export function ContactInboxPanel() {
 const { toast } = useToast();
 const [items, setItems] = useState<AdminContactMessage[]>([]);
 const [page, setPage] = useState(1);
 const [totalPages, setTotalPages] = useState(1);
 const [total, setTotal] = useState(0);
 const [isRead, setIsRead] = useState("");
 const [isHandled, setIsHandled] = useState("");
 const [search, setSearch] = useState("");
 const [appliedSearch, setAppliedSearch] = useState("");
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [busyId, setBusyId] = useState<string | null>(null);

 const fetchMessages = useCallback(async () => {
  try {
   const params = new URLSearchParams({ page: String(page), limit: "10" });
   if (isRead) params.set("isRead", isRead);
   if (isHandled) params.set("isHandled", isHandled);
   if (appliedSearch.trim()) params.set("search", appliedSearch.trim());
   const response = await api.get<Paginated<AdminContactMessage>>(`/admin/contact-messages?${params.toString()}`);
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null, error: errorMessage(cause) };
  }
 }, [page, isRead, isHandled, appliedSearch]);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await fetchMessages();
   if (!active) return;
   if (result.response) {
    setItems(result.response.items);
    setTotal(result.response.pagination.total);
    setTotalPages(result.response.pagination.totalPages);
    setError(null);
   } else {
    setError(result.error);
   }
   setLoading(false);
  })();
  return () => { active = false; };
 }, [fetchMessages]);

 async function patchMessage(item: AdminContactMessage, patch: { isRead?: boolean; isHandled?: boolean }) {
  setBusyId(item.id);
  try {
   const response = await api.patch<{ item: AdminContactMessage }>(`/admin/contact-messages/${item.id}`, patch);
   setItems((previous) => previous.map((entry) => (entry.id === item.id ? response.item : entry)));
   toast("Message updated.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setBusyId(null);
  }
 }

 function applyFilters(event: FormEvent) {
  event.preventDefault();
  setPage(1);
  setAppliedSearch(search);
  setLoading(true);
  setError(null);
 }

 return (
  <div className="space-y-5">
   <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3 border border-hairline bg-canvas p-4">
    <label className="min-w-[200px] flex-1">
     <span className={cn(MICRO_LABEL, "mb-1.5 block")}>Search Messages</span>
     <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, email, subject or message" className={INPUT_CLASS} />
    </label>
    <label>
     <span className={cn(MICRO_LABEL, "mb-1.5 block")}>Read or Unread</span>
     <select value={isRead} onChange={(e) => { setIsRead(e.target.value); setPage(1); setLoading(true); setError(null); }} className={cn(INPUT_CLASS, "w-auto")}>
      <option value="">All messages</option><option value="false">Unread only</option><option value="true">Read only</option>
     </select>
    </label>
    <label>
     <span className={cn(MICRO_LABEL, "mb-1.5 block")}>Reply Status</span>
     <select value={isHandled} onChange={(e) => { setIsHandled(e.target.value); setPage(1); setLoading(true); setError(null); }} className={cn(INPUT_CLASS, "w-auto")}>
      <option value="">All</option><option value="false">Still open</option><option value="true">Handled</option>
     </select>
    </label>
    <Button type="submit" variant="secondary">Search Messages</Button>
    <span className="ml-auto text-xs text-ink-muted">{total} message{total === 1 ? "" : "s"}</span>
   </form>

   {error ? <Notice tone="error">{error}</Notice> : null}

   {loading ? (
    <div className="space-y-3" aria-busy="true">{[0, 1].map((i) => <div key={i} className="h-28 animate-pulse border border-hairline bg-surface/60" />)}</div>
   ) : items.length === 0 ? (
    <div className="arch-grid border border-hairline px-6 py-12 text-center">
     <p className={MICRO_LABEL}>No messages yet</p>
     <p className="mx-auto mt-2 max-w-[44ch] text-sm leading-6 text-ink-secondary">Messages sent through the Contact page on the website will appear here.</p>
    </div>
   ) : (
    <ul className="space-y-3">
     {items.map((item) => (
      <li key={item.id} className={cn("border bg-canvas p-4", item.isRead ? "border-hairline" : "border-line-strong")}>
       <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
         <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          {!item.isRead ? <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-navy">Unread</span> : null}
          <span className={item.isHandled ? "rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800" : "rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800"}>{item.isHandled ? "Handled" : "Open"}</span>
          <span className="text-ink-muted">{formatDhakaDateTime(item.createdAt)}</span>
         </div>
         <h3 className="mt-1.5 font-display text-lg font-semibold text-ink">{item.subject || "(No subject given)"}</h3>
         <p className="mt-0.5 text-[13px] text-ink-secondary">{item.name} — <a href={`mailto:${item.email}`} className="underline decoration-line-strong underline-offset-4 hover:text-ink">{item.email}</a></p>
         <p className="mt-2 max-w-[80ch] whitespace-pre-line text-sm leading-6 text-ink-secondary">{item.message}</p>
         {item.handledBy ? <p className="mt-2 text-xs text-ink-muted">Marked handled by {item.handledBy}</p> : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
         <Button variant="secondary" size="sm" disabled={busyId === item.id} onClick={() => void patchMessage(item, { isRead: !item.isRead })}>{item.isRead ? "Mark as Unread" : "Mark as Read"}</Button>
         <Button variant={item.isHandled ? "secondary" : "primary"} size="sm" disabled={busyId === item.id} onClick={() => void patchMessage(item, { isHandled: !item.isHandled })}>{item.isHandled ? "Reopen Message" : "Mark as Handled"}</Button>
        </div>
       </div>
      </li>
     ))}
    </ul>
   )}

   {totalPages > 1 ? (
    <div className="flex items-center justify-between gap-3 border-t border-hairline pt-4 text-xs text-ink-muted">
     <Button variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => { setPage((p) => Math.max(1, p - 1)); setLoading(true); }}>← Previous Page</Button>
     <span className="tabular-nums">Page {page} of {totalPages}</span>
     <Button variant="secondary" size="sm" disabled={page >= totalPages || loading} onClick={() => { setPage((p) => Math.min(totalPages, p + 1)); setLoading(true); }}>Next Page →</Button>
    </div>
   ) : null}
  </div>
 );
}
