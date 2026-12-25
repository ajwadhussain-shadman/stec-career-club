"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { CinemaModal } from "@/components/admin/CinemaModal";
import { Button, INPUT_CLASS, MICRO_LABEL, Notice, TextAreaField } from "@/components/admin/ui";
import { useToast } from "@/components/admin/Toast";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaDateTime } from "@/lib/dhakaTime";
import type { AdminMembership, MembershipStatus, Paginated } from "@/types/admin";

const TABS: { value: string; label: string }[] = [
 { value: "PENDING", label: "Waiting" },
 { value: "APPROVED", label: "Approved" },
 { value: "REJECTED", label: "Rejected" },
 { value: "", label: "All Requests" },
];

const STATUS_LABEL: Record<MembershipStatus, string> = {
 PENDING: "Waiting",
 APPROVED: "Approved",
 REJECTED: "Rejected",
};
const DEPARTMENT_LABEL: Record<AdminMembership["department"], string> = {
 YARN: "Yarn Engineering",
 FABRIC: "Fabric Engineering",
 WET_PROCESS: "Wet Process Engineering",
 APPAREL: "Apparel Engineering",
};

const TONE: Record<MembershipStatus, string> = {
 PENDING: "bg-amber-50 text-amber-800",
 APPROVED: "bg-emerald-50 text-emerald-800",
 REJECTED: "bg-claret/10 text-claret",
};

export default function AdminMembershipsPage() {
 const { toast } = useToast();
 const [items, setItems] = useState<AdminMembership[]>([]);
 const [status, setStatus] = useState("PENDING");
 const [page, setPage] = useState(1);
 const [totalPages, setTotalPages] = useState(1);
 const [total, setTotal] = useState(0);
 const [searchInput, setSearchInput] = useState("");
 const [search, setSearch] = useState("");
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [reviewTarget, setReviewTarget] = useState<AdminMembership | null>(null);
 const [decision, setDecision] = useState<"APPROVED" | "REJECTED">("APPROVED");
 const [reviewNote, setReviewNote] = useState("");
 const [saving, setSaving] = useState(false);
 const [modalError, setModalError] = useState<string | null>(null);

 const fetchMemberships = useCallback(async () => {
  try {
   const params = new URLSearchParams({ page: String(page), limit: "15" });
   if (status) params.set("status", status);
   if (search.trim()) params.set("search", search.trim());
   const response = await api.get<Paginated<AdminMembership>>(`/admin/memberships?${params.toString()}`);
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null, error: errorMessage(cause) };
  }
 }, [page, status, search]);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await fetchMemberships();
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
 }, [fetchMemberships]);

 function applySearch(event: FormEvent) {
  event.preventDefault();
  setPage(1);
  setSearch(searchInput);
  setLoading(true);
 }

 function openReview(item: AdminMembership, nextDecision: "APPROVED" | "REJECTED") {
  setDecision(nextDecision);
  setReviewNote(item.reviewNote ?? "");
  setModalError(null);
  setReviewTarget(item);
 }

 async function submitReview(event: FormEvent) {
  event.preventDefault();
  if (!reviewTarget || saving) return;
  setSaving(true);
  setModalError(null);
  try {
   const response = await api.patch<{ item: AdminMembership; userSynced: boolean }>(`/admin/memberships/${reviewTarget.id}`, {
    status: decision, reviewNote: reviewNote.trim() || undefined,
   });
   setItems((previous) => previous.map((entry) => (entry.id === response.item.id ? response.item : entry)));
   toast(
    decision === "APPROVED"
     ? `Approved ${response.item.name}.${response.userSynced ? " Their account is now marked as a club member." : " No linked website account was found, so nothing else changed."}`
     : `Rejected ${response.item.name}.`,
    "success",
   );
   setReviewTarget(null);
   const refreshed = await fetchMemberships();
   if (refreshed.response) {
    setItems(refreshed.response.items);
    setTotal(refreshed.response.pagination.total);
    setTotalPages(refreshed.response.pagination.totalPages);
   }
  } catch (cause) {
   setModalError(errorMessage(cause));
  } finally {
   setSaving(false);
  }
 }

 return (
  <div className="space-y-5">
   <div>
    <p className={MICRO_LABEL}>Old Records</p>
    <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">Old Club Join Requests</h1>
    <p className="mt-1 max-w-[75ch] text-[13px] leading-6 text-ink-secondary">
     All students are now members by default. New sign-ups are approved
     inside Students &amp; Accounts. This page is kept only so old
     join-request records are not lost.
    </p>
   </div>

   <div className="rounded-lg border border-hairline bg-canvas-alt px-4 py-3.5 text-[13px] leading-6 text-ink-secondary">
    No one needs to apply to join the club or pay a membership fee.
    Approve new students in{" "}
    <Link href="/admin/users?status=PENDING" className="font-medium text-navy underline decoration-line-strong underline-offset-4 hover:decoration-navy">
     Students &amp; Accounts
    </Link>
    . Donation settings live in{" "}
    <Link href="/admin/donations" className="font-medium text-navy underline decoration-line-strong underline-offset-4 hover:decoration-navy">
     Donations
    </Link>
    .
   </div>

   <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
    <div role="group" aria-label="Request status" className="flex flex-wrap gap-1">
     {TABS.map((tab) => (
      <button
       key={tab.value || "all"}
       type="button"
       aria-pressed={status === tab.value}
       onClick={() => { setStatus(tab.value); setPage(1); setLoading(true); setItems([]); }}
       className={cn(
        "border-b-2 px-3 py-1.5 text-[13px] font-medium transition-colors",
        status === tab.value ? "border-navy text-navy" : "border-transparent text-ink-muted hover:text-navy",
       )}
      >
       {tab.label}
      </button>
     ))}
    </div>
    <form onSubmit={applySearch} className="flex items-center gap-2">
     <input aria-label="Search club join requests" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by name, email or student ID" className={cn(INPUT_CLASS, "w-64 py-1.5 text-[13px]")} />
     <Button type="submit" variant="secondary" size="sm">Search</Button>
    </form>
   </div>

   {error ? <Notice tone="error">{error}</Notice> : null}

   {loading ? (
    <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-32 animate-pulse border border-hairline bg-surface/60" />)}</div>
   ) : items.length === 0 ? (
    <div className="arch-grid border border-hairline px-6 py-14 text-center">
     <p className={MICRO_LABEL}>No old requests in this view</p>
     <p className="mx-auto mt-2 max-w-[50ch] text-sm leading-6 text-ink-secondary">Old membership applications would appear here for reference only. New students sign up on the Join page and are approved in Students &amp; Accounts.</p>
    </div>
   ) : (
    <ul className="space-y-3">
     {items.map((item) => (
      <li key={item.id} className="border border-hairline bg-canvas p-5">
       <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
         <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-medium", TONE[item.status])}>{STATUS_LABEL[item.status]}</span>
          <span className="text-ink-muted">{formatDhakaDateTime(item.createdAt)}</span>
          {item.userId ? <span className="font-medium text-navy">Has a website account</span> : <span className="text-ink-muted">No website account linked</span>}
         </div>
         <h2 className="mt-1.5 font-display text-lg font-semibold text-ink">{item.name}</h2>
         <p className="mt-0.5 text-[13px] text-ink-secondary">{item.email}{item.phone ? ` — ${item.phone}` : ""}{item.studentId ? ` — Student ID: ${item.studentId}` : ""}</p>
         <p className="mt-1 text-[13px] text-ink-secondary">{DEPARTMENT_LABEL[item.department]} — {item.batchLabel || "batch not given"}{item.preferredWing ? ` — prefers ${item.preferredWing}` : ""}</p>
         {item.motivation ? <p className="mt-2 max-w-[80ch] whitespace-pre-line rounded border border-hairline bg-canvas-alt p-3 text-[13px] leading-6 text-ink-secondary">{item.motivation}</p> : null}
         {item.paymentTxnId ? <p className="mt-1 text-xs text-ink-muted">Payment reference: {item.paymentTxnId}</p> : null}
         {item.reviewNote ? <p className="mt-2 border-l-2 border-line-strong pl-3 text-xs leading-5 text-ink-muted">Note from the team: {item.reviewNote}</p> : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
         <Button variant="primary" size="sm" disabled={item.status === "APPROVED"} onClick={() => openReview(item, "APPROVED")}>Approve</Button>
         <Button variant="danger" size="sm" disabled={item.status === "REJECTED"} onClick={() => openReview(item, "REJECTED")}>Reject</Button>
        </div>
       </div>
      </li>
     ))}
    </ul>
   )}

   {totalPages > 1 ? (
    <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
     <Button variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => { setPage((p) => Math.max(1, p - 1)); setLoading(true); }}>← Previous Page</Button>
     <span className="tabular-nums">Page {page} of {totalPages} — {total} total</span>
     <Button variant="secondary" size="sm" disabled={page >= totalPages || loading} onClick={() => { setPage((p) => Math.min(totalPages, p + 1)); setLoading(true); }}>Next Page →</Button>
    </div>
   ) : null}

   <CinemaModal open={reviewTarget !== null} onClose={() => { if (!saving) setReviewTarget(null); }} title={decision === "APPROVED" ? "Approve this club join request?" : "Reject this club join request?"} description={reviewTarget ? `${reviewTarget.name} — ${reviewTarget.email} — ${DEPARTMENT_LABEL[reviewTarget.department]} ${reviewTarget.batchLabel}` : undefined} maxWidthClass="max-w-lg">
    {reviewTarget ? (
     <form onSubmit={submitReview} className="space-y-4">
      {modalError ? <Notice tone="error">{modalError}</Notice> : null}
      {decision === "APPROVED" ? (
       <p className="text-sm leading-6 text-ink-secondary">Approving marks this request as Approved. If the student has a website account, it will also be marked as a club member.</p>
      ) : (
       <p className="text-sm leading-6 text-ink-secondary">Rejecting marks this request as Rejected. You can change it later if needed.</p>
      )}
      <TextAreaField label="Note for Other Admins (optional)" rows={3} value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} maxLength={1000} placeholder="Add a short note about this decision." />
      <div className="flex justify-end gap-2">
       <Button variant="secondary" disabled={saving} onClick={() => setReviewTarget(null)}>Cancel</Button>
       <Button type="submit" variant={decision === "APPROVED" ? "primary" : "danger"} disabled={saving}>{saving ? "Saving..." : decision === "APPROVED" ? "Approve Request" : "Reject Request"}</Button>
      </div>
     </form>
    ) : null}
   </CinemaModal>
  </div>
 );
}
