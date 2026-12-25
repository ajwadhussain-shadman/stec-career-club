"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ConfirmDialog } from "../ConfirmDialog";
import { CinemaModal } from "../CinemaModal";
import { SlidingTabs, type TabItem } from "../Tabs";
import { useToast } from "../Toast";
import {
 Button,
 CheckboxField,
 INPUT_CLASS,
 MICRO_LABEL,
 Notice,
 SectionCard,
 SelectField,
 TextAreaField,
 TextField,
} from "../ui";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaDateTime } from "@/lib/dhakaTime";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";
import type {
 AdminDonationConfig,
 AdminDonationRecord,
 DonationDonorType,
 DonationListResponse,
 DonationPaymentMethod,
 DonationPaymentType,
 DonationStatus,
} from "@/types/donations";

const TABS: readonly TabItem<"records" | "settings">[] = [
 { value: "records", label: "Received Donations" },
 { value: "settings", label: "Donation Settings & Payment Numbers" },
];

const STATUS_LABEL: Record<DonationStatus, string> = {
 PENDING: "Waiting to Check",
 VERIFIED: "Confirmed",
 REJECTED: "Not Matched",
};
const STATUS_TONE: Record<DonationStatus, string> = {
 PENDING: "bg-amber-50 text-amber-800",
 VERIFIED: "bg-emerald-50 text-emerald-800",
 REJECTED: "bg-claret/10 text-claret",
};
const DONOR_TYPE_LABEL: Record<DonationDonorType, string> = {
 STUDENT: "Student",
 ALUMNI: "Alumni",
 FACULTY: "Teacher / Staff",
 GUEST_SPONSOR: "Guest / Sponsor",
};
const PAYMENT_TYPE_LABEL: Record<DonationPaymentType, string> = {
 bkash: "bKash",
 nagad: "Nagad",
 rocket: "Rocket",
 bank: "Bank Transfer",
 other: "Other",
};

const FILTERS: Array<{ value: "" | DonationStatus; label: string }> = [
 { value: "", label: "All" },
 { value: "PENDING", label: "Waiting to Check" },
 { value: "VERIFIED", label: "Confirmed" },
 { value: "REJECTED", label: "Not Matched" },
];

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const amountFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function formatBdt(value: number): string {
 return `৳${amountFormatter.format(Number.isFinite(value) ? value : 0)}`;
}

function contactLine(record: AdminDonationRecord): string {
 return [record.email.trim(), record.phone.trim()].filter(Boolean).join(" — ");
}

function StatusBadge({ status }: { status: DonationStatus }) {
 return (
  <span className={cn("inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium", STATUS_TONE[status])}>
   {STATUS_LABEL[status]}
  </span>
 );
}

function CopyTransactionButton({ value }: { value: string }) {
 const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

 async function handleCopy() {
  try {
   await navigator.clipboard.writeText(value);
   setState("copied");
   window.setTimeout(() => setState("idle"), 1800);
  } catch {
   setState("failed");
  }
 }

 return (
  <button
   type="button"
   onClick={() => void handleCopy()}
   aria-label={`Copy Transaction ID ${value}`}
   className="inline-flex shrink-0 items-center justify-center rounded-lg border border-hairline bg-canvas px-2 py-1 text-[11px] font-semibold text-ink-secondary transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
  >
   {state === "copied" ? "Copied" : state === "failed" ? "Select and copy" : "Copy"}
  </button>
 );
}

/* ---------------------------- Received donations -------------------------- */

function ReceivedDonationsPanel() {
 const { toast } = useToast();
 const [items, setItems] = useState<AdminDonationRecord[]>([]);
 const [summary, setSummary] = useState<DonationListResponse["summary"]>({
  verifiedTotalBdt: 0,
  verifiedCount: 0,
  pendingCount: 0,
 });
 const [status, setStatus] = useState<"" | DonationStatus>("");
 const [searchInput, setSearchInput] = useState("");
 const [search, setSearch] = useState("");
 const [page, setPage] = useState(1);
 const [totalPages, setTotalPages] = useState(1);
 const [total, setTotal] = useState(0);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const [reviewTarget, setReviewTarget] = useState<{
  record: AdminDonationRecord;
  decision: "VERIFIED" | "REJECTED";
 } | null>(null);
 const [adminNote, setAdminNote] = useState("");
 const [saving, setSaving] = useState(false);
 const [modalError, setModalError] = useState<string | null>(null);

 const loadRecords = useCallback(async () => {
  try {
   const params = new URLSearchParams({ page: String(page), limit: "12" });
   if (status) params.set("status", status);
   if (search.trim()) params.set("search", search.trim());
   const response = await api.get<DonationListResponse>(
    `/admin/donations?${params.toString()}`,
   );
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null as DonationListResponse | null, error: errorMessage(cause) };
  }
 }, [page, status, search]);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await loadRecords();
   if (!active) return;
   if (result.response) {
    setItems(result.response.items);
    setSummary(result.response.summary);
    setTotal(result.response.pagination.total);
    setTotalPages(result.response.pagination.totalPages);
    setError(null);
   } else {
    setError(result.error);
   }
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [loadRecords]);

 function chooseStatus(next: "" | DonationStatus) {
  if (next === status && page === 1) return;
  setStatus(next);
  setPage(1);
  setLoading(true);
 }

 function submitSearch(event: FormEvent) {
  event.preventDefault();
  const next = searchInput.trim();
  if (next === search && page === 1) return;
  setSearch(next);
  setPage(1);
  setLoading(true);
 }

 function openReview(record: AdminDonationRecord, decision: "VERIFIED" | "REJECTED") {
  setReviewTarget({ record, decision });
  setAdminNote("");
  setModalError(null);
 }

 async function submitReview(event: FormEvent) {
  event.preventDefault();
  if (!reviewTarget || saving) return;
  setSaving(true);
  setModalError(null);
  try {
   await api.patch<{ item: AdminDonationRecord }>(
    `/admin/donations/${reviewTarget.record.id}`,
    {
     status: reviewTarget.decision,
     ...(adminNote.trim() ? { adminNote: adminNote.trim() } : {}),
    },
   );
   toast(
    reviewTarget.decision === "VERIFIED"
     ? `Confirmed the ${formatBdt(reviewTarget.record.amount)} donation from ${reviewTarget.record.donorName}.`
     : `Marked the donation from ${reviewTarget.record.donorName} as not matched.`,
    "success",
   );
   setReviewTarget(null);
   const refreshed = await loadRecords();
   if (refreshed.response) {
    setItems(refreshed.response.items);
    setSummary(refreshed.response.summary);
    setTotal(refreshed.response.pagination.total);
    setTotalPages(refreshed.response.pagination.totalPages);
   }
  } catch (cause) {
   setModalError(errorMessage(cause));
  } finally {
   setSaving(false);
  }
 }

 function actionButtons(record: AdminDonationRecord) {
  if (record.status !== "PENDING") {
   return (
    <span className="text-xs text-ink-muted">
     {record.status === "VERIFIED" ? "Already confirmed" : "Already marked not matched"}
    </span>
   );
  }
  return (
   <div className="flex flex-wrap gap-1.5">
    <Button variant="primary" size="sm" onClick={() => openReview(record, "VERIFIED")}>
     Confirm
    </Button>
    <Button variant="danger" size="sm" onClick={() => openReview(record, "REJECTED")}>
     Reject
    </Button>
   </div>
  );
 }

 return (
  <div className="space-y-5">
   <div className="grid divide-y divide-hairline border border-hairline bg-canvas sm:grid-cols-3 sm:divide-x sm:divide-y-0">
    <div className="p-5">
     <p className="text-[13px] font-medium text-ink-secondary">Total Confirmed (BDT)</p>
     <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-[-0.025em] text-ink">
      {formatBdt(summary.verifiedTotalBdt)}
     </p>
     <p className="mt-1 text-xs text-ink-muted">Donations checked and confirmed by the club team.</p>
    </div>
    <div className="p-5">
     <p className="text-[13px] font-medium text-ink-secondary">Waiting to Check</p>
     <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-[-0.025em] text-ink">
      {summary.pendingCount}
     </p>
     <p className="mt-1 text-xs text-ink-muted">New donation details that still need a quick check.</p>
    </div>
    <div className="p-5">
     <p className="text-[13px] font-medium text-ink-secondary">Confirmed Donations</p>
     <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-[-0.025em] text-ink">
      {summary.verifiedCount}
     </p>
     <p className="mt-1 text-xs text-ink-muted">Total donations whose Transaction ID was matched.</p>
    </div>
   </div>

   <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
    <div role="group" aria-label="Filter donations" className="flex flex-wrap gap-1">
     {FILTERS.map((filter) => (
      <button
       key={filter.value || "all"}
       type="button"
       aria-pressed={status === filter.value}
       onClick={() => chooseStatus(filter.value)}
       className={cn(
        "border-b-2 px-3 py-1.5 text-[13px] font-medium transition-colors",
        status === filter.value
         ? "border-navy text-navy"
         : "border-transparent text-ink-muted hover:text-navy",
       )}
      >
       {filter.label}
      </button>
     ))}
    </div>
    <form onSubmit={submitSearch} className="flex items-center gap-2">
     <input
      aria-label="Search donations by donor name or Transaction ID"
      value={searchInput}
      onChange={(e) => setSearchInput(e.target.value)}
      placeholder="Search name or Transaction ID"
      className={cn(INPUT_CLASS, "w-64 py-1.5 text-[13px]")}
     />
     <Button type="submit" variant="secondary" size="sm">Search</Button>
    </form>
   </div>

   {error ? <Notice tone="error">{error}</Notice> : null}

   {loading ? (
    <div className="space-y-3" aria-busy="true">
     {[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse border border-hairline bg-surface/60" />)}
    </div>
   ) : items.length === 0 ? (
    <div className="arch-grid border border-hairline px-6 py-14 text-center">
     <p className={MICRO_LABEL}>No donations in this view</p>
     <p className="mx-auto mt-2 max-w-[52ch] text-sm leading-6 text-ink-secondary">
      Donations sent through the Donate page will appear here for you to check and confirm.
     </p>
    </div>
   ) : (
    <>
     <div className="hidden overflow-x-auto border border-hairline bg-canvas md:block">
      <table className="w-full min-w-[1120px] border-collapse text-left text-[13px]">
       <thead>
        <tr className="border-b border-hairline bg-canvas-alt">
         {["Donor", "Group", "Amount (BDT)", "Method", "Transaction ID", "Date", "Note", "Status", "Actions"].map((heading) => (
          <th key={heading} className="px-4 py-2.5 text-[11px] font-medium text-ink-muted">{heading}</th>
         ))}
        </tr>
       </thead>
       <tbody>
        {items.map((record) => {
         const contact = contactLine(record);
         return (
          <tr key={record.id} className="border-b border-hairline align-top last:border-b-0">
           <td className="px-4 py-3">
            <p className="font-medium text-ink">{record.donorName}</p>
            {record.keepPrivate ? <p className="mt-0.5 text-[11px] text-ink-muted">Name kept private</p> : null}
            {contact ? <p className="mt-0.5 break-all text-xs text-ink-muted">{contact}</p> : null}
           </td>
           <td className="px-4 py-3 text-ink-secondary">{DONOR_TYPE_LABEL[record.donorType]}</td>
           <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-ink">{formatBdt(record.amount)}</td>
           <td className="px-4 py-3 text-ink-secondary">{record.paymentMethodLabel || "Not specified"}</td>
           <td className="px-4 py-3">
            <div className="flex items-center gap-2">
             <span className="font-mono text-xs text-ink">{record.transactionId}</span>
             <CopyTransactionButton value={record.transactionId} />
            </div>
           </td>
           <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-ink-secondary">{formatDhakaDateTime(record.createdAt) || "—"}</td>
           <td className="max-w-[220px] px-4 py-3 text-xs leading-5 text-ink-secondary">
            {record.note.trim() || "—"}
            {record.adminNote.trim() ? <span className="mt-1 block text-ink-muted">Team note: {record.adminNote}</span> : null}
           </td>
           <td className="px-4 py-3"><StatusBadge status={record.status} /></td>
           <td className="px-4 py-3">{actionButtons(record)}</td>
          </tr>
         );
        })}
       </tbody>
      </table>
     </div>

     <ul className="space-y-3 md:hidden">
      {items.map((record) => {
       const contact = contactLine(record);
       return (
        <li key={record.id} className="border border-hairline bg-canvas p-4">
         <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
           <p className="font-medium text-ink">{record.donorName}</p>
           <p className="mt-0.5 text-xs text-ink-muted">{DONOR_TYPE_LABEL[record.donorType]}{record.keepPrivate ? " — Name kept private" : ""}</p>
          </div>
          <StatusBadge status={record.status} />
         </div>
         <dl className="mt-4 space-y-3 border-t border-hairline pt-3.5 text-[13px]">
          <div className="flex items-start justify-between gap-4">
           <dt className="text-ink-muted">Amount (BDT)</dt>
           <dd className="text-right font-semibold tabular-nums text-ink">{formatBdt(record.amount)}</dd>
          </div>
          <div className="flex items-start justify-between gap-4">
           <dt className="text-ink-muted">Method</dt>
           <dd className="text-right text-ink">{record.paymentMethodLabel || "Not specified"}</dd>
          </div>
          <div className="flex items-start justify-between gap-4">
           <dt className="text-ink-muted">Transaction ID</dt>
           <dd className="flex flex-wrap items-center justify-end gap-2 text-right">
            <span className="font-mono text-xs text-ink">{record.transactionId}</span>
            <CopyTransactionButton value={record.transactionId} />
           </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
           <dt className="text-ink-muted">Date</dt>
           <dd className="text-right tabular-nums text-ink-secondary">{formatDhakaDateTime(record.createdAt) || "—"}</dd>
          </div>
          {contact ? (
           <div className="flex items-start justify-between gap-4">
            <dt className="text-ink-muted">Contact</dt>
            <dd className="break-all text-right text-ink-secondary">{contact}</dd>
           </div>
          ) : null}
          <div>
           <dt className="text-ink-muted">Note</dt>
           <dd className="mt-1 whitespace-pre-line leading-6 text-ink-secondary">{record.note.trim() || "—"}</dd>
          </div>
          {record.adminNote.trim() ? (
           <div>
            <dt className="text-ink-muted">Team note</dt>
            <dd className="mt-1 whitespace-pre-line leading-6 text-ink-secondary">{record.adminNote}</dd>
           </div>
          ) : null}
         </dl>
         <div className="mt-4 border-t border-hairline pt-3.5">{actionButtons(record)}</div>
        </li>
       );
      })}
     </ul>
    </>
   )}

   {totalPages > 1 ? (
    <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
     <Button variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => { setPage((p) => Math.max(1, p - 1)); setLoading(true); }}>← Previous Page</Button>
     <span className="tabular-nums">Page {page} of {totalPages} — {total} total</span>
     <Button variant="secondary" size="sm" disabled={page >= totalPages || loading} onClick={() => { setPage((p) => Math.min(totalPages, p + 1)); setLoading(true); }}>Next Page →</Button>
    </div>
   ) : null}

   <CinemaModal
    open={reviewTarget !== null}
    onClose={() => { if (!saving) setReviewTarget(null); }}
    title={reviewTarget?.decision === "VERIFIED" ? "Confirm this donation?" : "Mark this donation as not matched?"}
    description={
     reviewTarget
      ? `${reviewTarget.record.donorName} — ${formatBdt(reviewTarget.record.amount)} — Transaction ID ${reviewTarget.record.transactionId}`
      : undefined
    }
    maxWidthClass="max-w-lg"
   >
    {reviewTarget ? (
     <form onSubmit={submitReview} className="space-y-4">
      {modalError ? <Notice tone="error">{modalError}</Notice> : null}
      <p className="text-sm leading-6 text-ink-secondary">
       {reviewTarget.decision === "VERIFIED"
        ? "Confirming marks this donation as checked and adds it to the confirmed total. Make sure the Transaction ID matches the payment you received."
        : "Marking this as not matched keeps the record for reference and removes it from the waiting list. If the donor sends the right Transaction ID later, they can submit it again."}
      </p>
      <TextAreaField
       label="Note for Other Admins (optional)"
       rows={3}
       value={adminNote}
       onChange={(e) => setAdminNote(e.target.value)}
       maxLength={1000}
       placeholder="Example: Matched with the bKash statement."
      />
      <div className="flex justify-end gap-2">
       <Button variant="secondary" disabled={saving} onClick={() => setReviewTarget(null)}>Cancel</Button>
       <Button type="submit" variant={reviewTarget.decision === "VERIFIED" ? "primary" : "danger"} disabled={saving}>
        {saving ? "Saving..." : reviewTarget.decision === "VERIFIED" ? "Confirm Donation" : "Mark as Not Matched"}
       </Button>
      </div>
     </form>
    ) : null}
   </CinemaModal>
  </div>
 );
}

/* ----------------------- Donation settings & methods ---------------------- */

interface MethodDraft {
 id: string;
 label: string;
 type: DonationPaymentType;
 accountName: string;
 accountNumber: string;
 branchOrRouting: string;
 instructions: string;
 isActive: boolean;
}

const EMPTY_METHOD: Omit<MethodDraft, "id"> = {
 label: "",
 type: "bkash",
 accountName: "",
 accountNumber: "",
 branchOrRouting: "",
 instructions: "",
 isActive: true,
};

function DonationSettingsPanel() {
 const { toast } = useToast();
 const [config, setConfig] = useState<AdminDonationConfig | null>(null);
 const [amountsText, setAmountsText] = useState("");
 const [loading, setLoading] = useState(true);
 const [loadError, setLoadError] = useState<string | null>(null);
 const [saving, setSaving] = useState(false);
 const [saveError, setSaveError] = useState<string | null>(null);
 const [dirty, setDirty] = useState(false);

 const [methodModal, setMethodModal] = useState<{ mode: "add" } | { mode: "edit"; index: number } | null>(null);
 const [methodDraft, setMethodDraft] = useState<MethodDraft>({ id: "", ...EMPTY_METHOD });
 const [methodError, setMethodError] = useState<string | null>(null);
 const [deleteIndex, setDeleteIndex] = useState<number | null>(null);

 useUnsavedChanges(dirty && !saving);

 const applyConfig = useCallback((next: AdminDonationConfig) => {
  setConfig(next);
  setAmountsText(next.suggestedAmounts.join(", "));
  setDirty(false);
 }, []);

 const loadConfig = useCallback(async () => {
  try {
   const response = await api.get<{ config: AdminDonationConfig }>("/admin/donations/config");
   return { config: response.config, error: null as string | null };
  } catch (cause) {
   return { config: null as AdminDonationConfig | null, error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await loadConfig();
   if (!active) return;
   if (result.config) applyConfig(result.config);
   else setLoadError(result.error);
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [loadConfig, applyConfig]);

 async function retryLoad() {
  setLoading(true);
  setLoadError(null);
  const result = await loadConfig();
  if (result.config) applyConfig(result.config);
  else setLoadError(result.error);
  setLoading(false);
 }

 function updateField<K extends "donationsEnabled" | "pageTitle" | "pageIntro">(
  key: K,
  value: AdminDonationConfig[K],
 ) {
  setConfig((previous) => (previous ? { ...previous, [key]: value } : previous));
  setDirty(true);
 }

 function updateMethods(updater: (methods: DonationPaymentMethod[]) => DonationPaymentMethod[]) {
  setConfig((previous) => {
   if (!previous) return previous;
   return {
    ...previous,
    paymentMethods: updater(previous.paymentMethods).map((method, index) => ({
     ...method,
     order: index,
    })),
   };
  });
  setDirty(true);
 }

 function openAddMethod() {
  setMethodDraft({
   id: `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
   ...EMPTY_METHOD,
  });
  setMethodError(null);
  setMethodModal({ mode: "add" });
 }

 function openEditMethod(index: number) {
  const method = config?.paymentMethods[index];
  if (!method) return;
  setMethodDraft({ ...method });
  setMethodError(null);
  setMethodModal({ mode: "edit", index });
 }

 function saveMethod(event: FormEvent) {
  event.preventDefault();
  if (!methodModal) return;
  if (!methodDraft.label.trim()) {
   setMethodError("Add a short name for this payment method, like bKash Personal.");
   return;
  }
  const nextMethod: DonationPaymentMethod = {
   id: methodDraft.id,
   label: methodDraft.label.trim(),
   type: methodDraft.type,
   accountName: methodDraft.accountName.trim(),
   accountNumber: methodDraft.accountNumber.trim(),
   branchOrRouting: methodDraft.branchOrRouting.trim(),
   instructions: methodDraft.instructions.trim(),
   isActive: methodDraft.isActive,
   order: 0,
  };
  updateMethods((methods) => {
   if (methodModal.mode === "edit") {
    return methods.map((method, index) => (index === methodModal.index ? nextMethod : method));
   }
   return [...methods, nextMethod];
  });
  setMethodModal(null);
 }

 function toggleMethod(index: number) {
  updateMethods((methods) => methods.map((method, i) => (i === index ? { ...method, isActive: !method.isActive } : method)));
 }

 function moveMethod(index: number, direction: -1 | 1) {
  const target = index + direction;
  if (!config || target < 0 || target >= config.paymentMethods.length) return;
  updateMethods((methods) => {
   const next = [...methods];
   const [moved] = next.splice(index, 1);
   if (!moved) return methods;
   next.splice(target, 0, moved);
   return next;
  });
 }

 function confirmDeleteMethod() {
  if (deleteIndex === null) return;
  updateMethods((methods) => methods.filter((_, index) => index !== deleteIndex));
  setDeleteIndex(null);
 }

 async function handleSave(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (!config || saving) return;
  setSaveError(null);

  const tokens = amountsText.split(/[\s,]+/).map((token) => token.trim()).filter(Boolean);
  if (tokens.length > 12) {
   setSaveError("Add no more than 12 suggested amounts.");
   return;
  }
  const suggestedAmounts: number[] = [];
  for (const token of tokens) {
   if (!/^\d+$/.test(token)) {
    setSaveError("Use whole numbers separated by commas for suggested amounts, like 100, 250, 500.");
    return;
   }
   const value = Number(token);
   if (!Number.isFinite(value) || value < 1 || value > 1_000_000) {
    setSaveError("Each suggested amount must be a whole number between 1 and 1,000,000 BDT.");
    return;
   }
   suggestedAmounts.push(value);
  }
  if (new Set(suggestedAmounts).size !== suggestedAmounts.length) {
   setSaveError("Each suggested amount can only be listed once.");
   return;
  }
  if (config.paymentMethods.some((method) => !method.label.trim())) {
   setSaveError("Every payment method needs a short name before saving.");
   return;
  }

  setSaving(true);
  try {
   const response = await api.put<{ config: AdminDonationConfig }>("/admin/donations/config", {
    donationsEnabled: config.donationsEnabled,
    pageTitle: config.pageTitle.trim(),
    pageIntro: config.pageIntro.trim(),
    suggestedAmounts,
    paymentMethods: config.paymentMethods.map((method) => ({
     ...(OBJECT_ID_PATTERN.test(method.id) ? { id: method.id } : {}),
     label: method.label.trim(),
     type: method.type,
     accountName: method.accountName.trim(),
     accountNumber: method.accountNumber.trim(),
     branchOrRouting: method.branchOrRouting.trim(),
     instructions: method.instructions.trim(),
     isActive: method.isActive,
    })),
   });
   applyConfig(response.config);
   toast("Donation settings saved. The Donate page will show these changes.", "success");
  } catch (cause) {
   setSaveError(errorMessage(cause));
  } finally {
   setSaving(false);
  }
 }

 if (loading) {
  return (
   <div className="space-y-4" aria-busy="true">
    <div className="h-10 w-48 animate-pulse bg-surface" />
    <div className="h-56 animate-pulse border border-hairline bg-surface/60" />
    <div className="h-56 animate-pulse border border-hairline bg-surface/60" />
   </div>
  );
 }

 if (loadError || !config) {
  return (
   <div className="space-y-4">
    <Notice tone="error">{loadError ?? "We couldn't load the donation settings. Please try again."}</Notice>
    <Button variant="secondary" onClick={() => void retryLoad()}>Try Again</Button>
   </div>
  );
 }

 const deleteTarget = deleteIndex !== null ? config.paymentMethods[deleteIndex] : null;

 return (
  <>
   <form onSubmit={handleSave} noValidate className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
     <p className="max-w-[72ch] text-[13px] leading-6 text-ink-secondary">
      Control what visitors see on the Donate page and add the real
      payment numbers they should use. Donations are always voluntary.
      Leave payment numbers empty until you have real details to add.
     </p>
     <div className="flex items-center gap-3">
      {dirty ? <span className="text-xs text-claret">You have unsaved changes</span> : null}
      <Button type="submit" variant="primary" disabled={saving || !dirty}>
       {saving ? "Saving..." : "Save Settings"} <span aria-hidden>→</span>
      </Button>
     </div>
    </div>

    {saveError ? <Notice tone="error">{saveError}</Notice> : null}

    <SectionCard
     title="Donate Page Text & Amounts"
     description="The heading, short introduction, and optional quick-select amounts shown at the top of the Donate page."
    >
     <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
      <CheckboxField
       label="Show Donations Page on Website"
       hint="When this is off, visitors see a polite message pointing them to the Contact page instead of payment numbers."
       checked={config.donationsEnabled}
       onChange={(e) => updateField("donationsEnabled", e.target.checked)}
      />
      <span className="text-[13px] font-medium text-navy">
       {config.donationsEnabled ? "Currently On" : "Currently Off"}
      </span>
     </div>
     <TextField
      label="Donate Page Title"
      value={config.pageTitle}
      onChange={(e) => updateField("pageTitle", e.target.value)}
      maxLength={160}
      placeholder="Support Career Club STEC"
      hint="The main heading at the top of the Donate page."
     />
     <TextAreaField
      label="Short Introduction"
      rows={3}
      value={config.pageIntro}
      onChange={(e) => updateField("pageIntro", e.target.value)}
      maxLength={1000}
      placeholder="Explain how donations help the club."
      hint="Shown under the heading. Keep it short and honest."
     />
     <TextField
      label="Suggested Amounts (BDT)"
      value={amountsText}
      onChange={(e) => {
       setAmountsText(e.target.value);
       setDirty(true);
      }}
      maxLength={120}
      placeholder="Example: 100, 250, 500, 1000"
      hint="Separate whole numbers with commas. Leave blank to hide quick-select amount buttons. Add up to 12 amounts."
     />
    </SectionCard>

    <SectionCard
     title="Payment Numbers"
     description="Add each real bKash, Nagad, Rocket, bank, or other payment method people should use. Only methods marked as shown appear on the Donate page."
     actions={
      <Button size="sm" disabled={config.paymentMethods.length >= 30} onClick={openAddMethod}>
       + Add Payment Method
      </Button>
     }
    >
     {config.paymentMethods.length === 0 ? (
      <div className="arch-grid border border-dashed border-line-strong px-5 py-10 text-center">
       <p className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
        No payment numbers added yet
       </p>
       <p className="mx-auto mt-1.5 max-w-[60ch] text-[13px] leading-6 text-ink-muted">
        Until you add one, the Donate page tells visitors that payment
        numbers haven&apos;t been added yet and invites them to message the
        club on the Contact page. Never add placeholder or fake numbers.
       </p>
       <Button className="mt-5" size="sm" variant="primary" onClick={openAddMethod}>
        + Add Payment Method
       </Button>
      </div>
     ) : (
      <ul className="space-y-3">
       {config.paymentMethods.map((method, index) => (
        <li key={method.id} className="border border-hairline bg-canvas-alt p-4">
         <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
           <p className="text-xs font-medium text-ink-muted">
            {PAYMENT_TYPE_LABEL[method.type] ?? "Payment"} — {method.isActive ? "Shown on Donate page" : "Hidden from Donate page"}
           </p>
           <p className="mt-1 font-display text-lg font-semibold tracking-[-0.015em] text-ink">
            {method.label || "(No name yet)"}
           </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
           <Button size="sm" variant="secondary" onClick={() => openEditMethod(index)}>Edit</Button>
           <Button size="sm" variant="secondary" onClick={() => toggleMethod(index)}>
            {method.isActive ? "Hide" : "Show"}
           </Button>
           <Button size="sm" variant="secondary" disabled={index === 0} onClick={() => moveMethod(index, -1)}>Move Up</Button>
           <Button size="sm" variant="secondary" disabled={index === config.paymentMethods.length - 1} onClick={() => moveMethod(index, 1)}>Move Down</Button>
           <Button size="sm" variant="danger" onClick={() => setDeleteIndex(index)}>Delete</Button>
          </div>
         </div>
         <dl className="mt-4 grid gap-3 border-t border-hairline pt-3.5 text-[13px] sm:grid-cols-2">
          <div>
           <dt className="text-ink-muted">Account Name</dt>
           <dd className="mt-0.5 text-ink">{method.accountName.trim() || "—"}</dd>
          </div>
          <div>
           <dt className="text-ink-muted">Account Number</dt>
           <dd className="mt-0.5 break-all tabular-nums text-ink">{method.accountNumber.trim() || "—"}</dd>
          </div>
          {method.branchOrRouting.trim() ? (
           <div className="sm:col-span-2">
            <dt className="text-ink-muted">Branch or Routing Number</dt>
            <dd className="mt-0.5 break-all tabular-nums text-ink">{method.branchOrRouting}</dd>
           </div>
          ) : null}
         </dl>
         {method.instructions.trim() ? (
          <p className="mt-3 whitespace-pre-line border-t border-hairline pt-3 text-[13px] leading-6 text-ink-secondary">
           {method.instructions}
          </p>
         ) : null}
        </li>
       ))}
      </ul>
     )}
    </SectionCard>

    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
     <p className="text-xs text-ink-muted">Your changes are saved when you click Save Settings.</p>
     <Button type="submit" variant="primary" disabled={saving || !dirty}>
      {saving ? "Saving..." : "Save Settings"} <span aria-hidden>→</span>
     </Button>
    </div>
   </form>

   <CinemaModal
    open={methodModal !== null}
    onClose={() => { if (!saving) setMethodModal(null); }}
    title={methodModal?.mode === "edit" ? "Edit Payment Method" : "Add Payment Method"}
    description="Fill in the real details people should use to send a donation. Leave a field blank if it does not apply."
    maxWidthClass="max-w-lg"
   >
    <form onSubmit={saveMethod} className="space-y-4">
     {methodError ? <Notice tone="error">{methodError}</Notice> : null}
     <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
       label="Payment Type"
       value={methodDraft.type}
       onChange={(e) => setMethodDraft({ ...methodDraft, type: e.target.value as DonationPaymentType })}
      >
       {(Object.keys(PAYMENT_TYPE_LABEL) as DonationPaymentType[]).map((type) => (
        <option key={type} value={type}>{PAYMENT_TYPE_LABEL[type]}</option>
       ))}
      </SelectField>
      <TextField
       label="Short Name *"
       value={methodDraft.label}
       onChange={(e) => setMethodDraft({ ...methodDraft, label: e.target.value })}
       maxLength={80}
       placeholder="Example: Club bKash (Personal)"
      />
      <TextField
       label="Account Name"
       value={methodDraft.accountName}
       onChange={(e) => setMethodDraft({ ...methodDraft, accountName: e.target.value })}
       maxLength={120}
       placeholder="Type the account holder's name"
      />
      <TextField
       label="Account Number"
       value={methodDraft.accountNumber}
       onChange={(e) => setMethodDraft({ ...methodDraft, accountNumber: e.target.value })}
       maxLength={80}
       placeholder="Type the real account or mobile number"
      />
      <TextField
       className="sm:col-span-2"
       label="Branch or Routing Number (optional)"
       value={methodDraft.branchOrRouting}
       onChange={(e) => setMethodDraft({ ...methodDraft, branchOrRouting: e.target.value })}
       maxLength={120}
       placeholder="Only needed for bank transfers"
       hint="Leave blank for bKash, Nagad, Rocket, or other mobile methods."
      />
     </div>
     <TextAreaField
      label="Short Instructions (optional)"
      rows={2}
      value={methodDraft.instructions}
      onChange={(e) => setMethodDraft({ ...methodDraft, instructions: e.target.value })}
      maxLength={600}
      placeholder="Example: Send money, then send the transaction details on this page."
     />
     <CheckboxField
      label="Show this payment method on the Donate page"
      hint="Uncheck to keep the details saved but hidden from visitors."
      checked={methodDraft.isActive}
      onChange={(e) => setMethodDraft({ ...methodDraft, isActive: e.target.checked })}
     />
     <div className="flex justify-end gap-2 pt-1">
      <Button variant="secondary" onClick={() => setMethodModal(null)}>Cancel</Button>
      <Button type="submit" variant="primary">
       {methodModal?.mode === "edit" ? "Save Payment Method" : "Add Payment Method"}
      </Button>
     </div>
    </form>
   </CinemaModal>

   <ConfirmDialog
    open={deleteIndex !== null}
    title="Delete this payment method?"
    message={
     deleteTarget
      ? `Delete "${deleteTarget.label || "this payment method"}"? If you only want to hide it, choose Hide instead. Save Settings after this to keep the change.`
      : "Delete this payment method?"
    }
    confirmLabel="Delete Payment Method"
    onCancel={() => setDeleteIndex(null)}
    onConfirm={confirmDeleteMethod}
   />
  </>
 );
}

/* --------------------------------- Page ---------------------------------- */

export function AdminDonationsPage() {
 const [tab, setTab] = useState<"records" | "settings">("records");

 return (
  <div className="space-y-5">
   <div>
    <p className={MICRO_LABEL}>Club Support</p>
    <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">Donations</h1>
    <p className="mt-1 max-w-[76ch] text-[13px] leading-6 text-ink-secondary">
     Check donation details sent from the Donate page and manage the
     payment numbers visitors should use. Donations are voluntary, and
     every STEC student is already a club member for free.
    </p>
   </div>

   <SlidingTabs
    tabs={TABS}
    active={tab}
    onChange={setTab}
    ariaLabel="Donation sections"
   />

   <div role="tabpanel" aria-label={TABS[0].label} hidden={tab !== "records"}>
    <ReceivedDonationsPanel />
   </div>
   <div role="tabpanel" aria-label={TABS[1].label} hidden={tab !== "settings"}>
    <DonationSettingsPanel />
   </div>
  </div>
 );
}
