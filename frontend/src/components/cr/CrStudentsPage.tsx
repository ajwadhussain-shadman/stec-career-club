"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CinemaModal } from "@/components/admin/CinemaModal";
import { useToast } from "@/components/admin/Toast";
import {
 Button,
 INPUT_CLASS,
 Notice,
 TextAreaField,
} from "@/components/admin/ui";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import {
 CR_STUDENT_STATUS_LABEL,
 CR_STUDENT_STATUS_TONE,
 crApiPath,
 formatCrStudentBatch,
} from "@/lib/cr";
import { formatDhakaDate } from "@/lib/dhakaTime";
import type { CrStudent, CrStudentsResponse } from "@/types/cr";
import {
 PORTAL_CARD,
 PortalBadge,
 PortalEmpty,
 PortalError,
 PortalPageHeading,
} from "@/components/portal/PortalUi";

type StatusFilter = "PENDING" | "APPROVED" | "REJECTED";

const STATUS_TABS: Array<{ value: StatusFilter; label: string }> = [
 { value: "PENDING", label: "Waiting to Approve" },
 { value: "APPROVED", label: "Approved" },
 { value: "REJECTED", label: "Rejected" },
];

export function CrStudentsPage() {
 const { toast } = useToast();
 const [status, setStatus] = useState<StatusFilter>("PENDING");
 const [statusReady, setStatusReady] = useState(false);
 const [searchInput, setSearchInput] = useState("");
 const [search, setSearch] = useState("");
 const [page, setPage] = useState(1);
 const [data, setData] = useState<CrStudentsResponse | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const [reviewTarget, setReviewTarget] = useState<{
  student: CrStudent;
  decision: "approve" | "reject";
 } | null>(null);
 const [reason, setReason] = useState("");
 const [reviewError, setReviewError] = useState<string | null>(null);
 const [reviewing, setReviewing] = useState(false);

 const fetchStudents = useCallback(async () => {
  try {
   const params = new URLSearchParams({
    page: String(page),
    limit: "20",
    status,
   });
   if (search.trim()) params.set("search", search.trim());
   const response = await api.get<CrStudentsResponse>(
    crApiPath(`/cr/students?${params.toString()}`),
   );
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null as CrStudentsResponse | null, error: errorMessage(cause) };
  }
 }, [page, status, search]);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   const requested = new URLSearchParams(window.location.search).get("status");
   if (requested === "PENDING" || requested === "APPROVED" || requested === "REJECTED") {
    setStatus(requested);
   }
   setStatusReady(true);
  })();
  return () => {
   active = false;
  };
 }, []);

 useEffect(() => {
  if (!statusReady) return;
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   const result = await fetchStudents();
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
 }, [fetchStudents, statusReady]);

 function syncStatusUrl(next: StatusFilter) {
  const params = new URLSearchParams(window.location.search);
  params.set("status", next);
  const query = params.toString();
  window.history.replaceState(
   null,
   "",
   `${window.location.pathname}${query ? `?${query}` : ""}`,
  );
 }

 function chooseStatus(next: StatusFilter) {
  if (next === status && page === 1) return;
  syncStatusUrl(next);
  setStatus(next);
  setPage(1);
  setLoading(true);
 }

 function applySearch(event: FormEvent) {
  event.preventDefault();
  const next = searchInput.trim();
  if (next === search && page === 1) return;
  setSearch(next);
  setPage(1);
  setLoading(true);
 }

 function clearSearch() {
  setSearchInput("");
  setSearch("");
  setPage(1);
  setLoading(true);
 }

 async function retry() {
  setLoading(true);
  setError(null);
  const result = await fetchStudents();
  if (result.response) {
   setData(result.response);
   setError(null);
  } else {
   setError(result.error);
  }
  setLoading(false);
 }

 function openReview(student: CrStudent, decision: "approve" | "reject") {
  setReason("");
  setReviewError(null);
  setReviewTarget({ student, decision });
 }

 async function submitReview(event: FormEvent) {
  event.preventDefault();
  if (!reviewTarget || reviewing) return;
  setReviewing(true);
  setReviewError(null);
  try {
   await api.patch(crApiPath(`/cr/students/${reviewTarget.student.id}/review`), {
    decision: reviewTarget.decision,
    ...(reviewTarget.decision === "reject" && reason.trim()
     ? { rejectedReason: reason.trim() }
     : {}),
   });
   const name = reviewTarget.student.name || reviewTarget.student.email;
   toast(
    reviewTarget.decision === "approve"
     ? `Approved ${name}. They are now a club member automatically.`
     : `Rejected ${name}.`,
    "success",
   );
   setReviewTarget(null);
   window.dispatchEvent(new Event("ccs:cr-pending-changed"));
   const result = await fetchStudents();
   if (result.response) {
    setData(result.response);
    setError(null);
   }
  } catch (cause) {
   setReviewError(errorMessage(cause));
  } finally {
   setReviewing(false);
  }
 }

 const items = data?.items ?? [];
 const pagination = data?.pagination;

 return (
  <div className="space-y-5">
   <PortalPageHeading
    title="My Batch Students"
    description="Approve or reject students who signed up for your batch. Only students waiting for approval can be approved or rejected."
   />

   <p className="rounded-lg border border-hairline bg-canvas-alt px-4 py-3 text-[13px] leading-6 text-ink-secondary">
    Approving a student automatically makes them a club member. There is no
    separate membership fee or application to check.
   </p>

   <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
    <div role="group" aria-label="Student status" className="flex flex-wrap gap-1">
     {STATUS_TABS.map((tab) => (
      <button
       key={tab.value}
       type="button"
       aria-pressed={status === tab.value}
       onClick={() => chooseStatus(tab.value)}
       className={cn(
        "border-b-2 px-3 py-1.5 text-[13px] font-medium transition-colors",
        status === tab.value
         ? "border-navy text-navy"
         : "border-transparent text-ink-muted hover:text-navy",
       )}
      >
       {tab.label}
      </button>
     ))}
    </div>
    <form onSubmit={applySearch} className="flex flex-wrap items-center gap-2">
     <input
      aria-label="Search students by name, email, or Student ID"
      value={searchInput}
      onChange={(e) => setSearchInput(e.target.value)}
      placeholder="Search name, email, or Student ID"
      className={cn(INPUT_CLASS, "w-64 py-1.5 text-[13px]")}
     />
     <Button type="submit" variant="secondary" size="sm">Search</Button>
     {search ? (
      <Button type="button" variant="ghost" size="sm" onClick={clearSearch}>Clear</Button>
     ) : null}
    </form>
   </div>

   {error && data ? <Notice tone="error">{error}</Notice> : null}

   {loading || !statusReady ? (
    <div className="space-y-3" aria-busy="true">
     {[0, 1, 2].map((item) => (
      <div key={item} className="h-32 animate-pulse rounded-2xl bg-surface" />
     ))}
    </div>
   ) : error && !data ? (
    <PortalError message={error} onRetry={() => void retry()} />
   ) : items.length === 0 ? (
    <PortalEmpty
     title={
      search
       ? "No students match this search"
       : status === "PENDING"
        ? "No students are waiting for approval"
        : status === "APPROVED"
         ? "No approved students yet"
         : "No rejected students"
     }
    >
     <p>
      {search
       ? "Try a different name, email, or Student ID, or clear the search."
       : status === "PENDING"
        ? "When a new student signs up for your batch, they will appear here for approval."
        : status === "APPROVED"
         ? "Approved students in your batch will appear here."
         : "Students you reject will appear here for reference."}
     </p>
    </PortalEmpty>
   ) : (
    <>
     <p className="text-xs text-ink-muted">
      Showing {items.length} of {pagination?.total ?? items.length} student
      {(pagination?.total ?? items.length) === 1 ? "" : "s"}
     </p>
     <ul className="space-y-3">
      {items.map((student) => (
       <li key={student.id} className={cn(PORTAL_CARD, "p-5")}>
        <div className="flex flex-wrap items-start justify-between gap-3">
         <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
           <h2 className="font-display text-lg font-semibold leading-snug tracking-[-0.015em] text-ink">
            {student.name || "(No name)"}
           </h2>
           <PortalBadge
            label={CR_STUDENT_STATUS_LABEL[student.status] ?? student.status}
            tone={CR_STUDENT_STATUS_TONE[student.status] ?? "bg-surface text-ink-secondary"}
           />
          </div>
          <p className="mt-1 break-all text-[13px] text-ink-secondary">{student.email}</p>
          <dl className="mt-3 grid gap-x-8 gap-y-1.5 text-[13px] sm:grid-cols-2">
           <div className="flex gap-2">
            <dt className="shrink-0 text-ink-muted">Student ID:</dt>
            <dd className="min-w-0 break-words font-medium tabular-nums text-ink">
             {student.studentId || "Not set"}
            </dd>
           </div>
           <div className="flex gap-2">
            <dt className="shrink-0 text-ink-muted">Batch:</dt>
            <dd className="min-w-0 break-words font-medium text-ink">
             {formatCrStudentBatch(student)}
            </dd>
           </div>
           <div className="flex gap-2">
            <dt className="shrink-0 text-ink-muted">Phone:</dt>
            <dd className="min-w-0 break-words font-medium text-ink">
             {student.phone.trim() || "Not added"}
            </dd>
           </div>
           <div className="flex gap-2">
            <dt className="shrink-0 text-ink-muted">Signed up:</dt>
            <dd className="min-w-0 font-medium text-ink">
             {student.createdAt ? formatDhakaDate(student.createdAt) : "—"}
            </dd>
           </div>
          </dl>
          {student.status === "PENDING" && student.pendingChangeSummary ? (
           <p className="mt-3 rounded-lg bg-surface px-3.5 py-2.5 text-[13px] leading-6 text-ink-secondary">
            Requested change: {student.pendingChangeSummary}
           </p>
          ) : null}
          {student.status === "APPROVED" ? (
           <p className="mt-2 text-xs text-ink-muted">Club member automatically.</p>
          ) : null}
          {student.status === "REJECTED" && student.rejectedReason ? (
           <p className="mt-2 rounded-lg bg-claret/10 px-3.5 py-2.5 text-[13px] leading-6 text-claret">
            Reason: {student.rejectedReason}
           </p>
          ) : null}
         </div>
         {student.status === "PENDING" ? (
          <div className="flex shrink-0 flex-wrap gap-2">
           <Button variant="primary" size="sm" onClick={() => openReview(student, "approve")}>
            Approve
           </Button>
           <Button variant="danger" size="sm" onClick={() => openReview(student, "reject")}>
            Reject
           </Button>
          </div>
         ) : null}
        </div>
       </li>
      ))}
     </ul>
    </>
   )}

   {pagination && pagination.totalPages > 1 ? (
    <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
     <Button
      variant="secondary"
      size="sm"
      disabled={page <= 1 || loading}
      onClick={() => { setPage((p) => Math.max(1, p - 1)); setLoading(true); }}
     >
      ← Previous Page
     </Button>
     <span className="tabular-nums">Page {page} of {pagination.totalPages}</span>
     <Button
      variant="secondary"
      size="sm"
      disabled={page >= pagination.totalPages || loading}
      onClick={() => { setPage((p) => Math.min(pagination.totalPages, p + 1)); setLoading(true); }}
     >
      Next Page →
     </Button>
    </div>
   ) : null}

   <CinemaModal
    open={reviewTarget !== null}
    onClose={() => { if (!reviewing) setReviewTarget(null); }}
    title={reviewTarget?.decision === "approve" ? "Approve this student?" : "Reject this student?"}
    description={
     reviewTarget
      ? `${reviewTarget.student.name || "(No name)"} — ${reviewTarget.student.email}`
      : undefined
    }
    maxWidthClass="max-w-lg"
   >
    {reviewTarget ? (
     <form onSubmit={submitReview} className="space-y-4">
      {reviewError ? <Notice tone="error">{reviewError}</Notice> : null}
      <p className="text-sm leading-6 text-ink-secondary">
       {reviewTarget.decision === "approve"
        ? `${reviewTarget.student.name || "This student"} will be marked as Approved and automatically become a club member. They will be able to open the Student Portal.`
        : "This student will be marked as Rejected. They will not be able to open the Student Portal unless you or an Admin approve their account later."}
      </p>
      {reviewTarget.decision === "reject" ? (
       <TextAreaField
        label="Reason (optional, shown to the student)"
        rows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        placeholder="Example: Student ID could not be verified."
       />
      ) : null}
      <div className="flex justify-end gap-2">
       <Button variant="secondary" disabled={reviewing} onClick={() => setReviewTarget(null)}>
        Cancel
       </Button>
       <Button
        type="submit"
        variant={reviewTarget.decision === "approve" ? "primary" : "danger"}
        disabled={reviewing}
       >
        {reviewing
         ? "Saving..."
         : reviewTarget.decision === "approve"
          ? "Approve Student"
          : "Reject Student"}
       </Button>
      </div>
     </form>
    ) : null}
   </CinemaModal>
  </div>
 );
}
