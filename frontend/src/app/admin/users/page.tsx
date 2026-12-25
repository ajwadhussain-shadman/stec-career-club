"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CinemaModal } from "@/components/admin/CinemaModal";
import { Button, INPUT_CLASS, MICRO_LABEL, Notice, SelectField, TextField } from "@/components/admin/ui";
import { useToast } from "@/components/admin/Toast";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { AdminCohort, AdminUser, Paginated, UserRole, UserStatus } from "@/types/admin";

const ROLES: UserRole[] = ["STUDENT", "CR", "ADMIN"];
const STATUSES: UserStatus[] = ["PENDING", "APPROVED", "REJECTED"];
const DEPARTMENTS = ["YARN", "FABRIC", "WET_PROCESS", "APPAREL"] as const;

const ROLE_LABEL: Record<UserRole, string> = {
 STUDENT: "Student",
 CR: "CR (Class Representative)",
 ADMIN: "Admin",
};
const STATUS_LABEL: Record<UserStatus, string> = {
 PENDING: "Waiting to Approve",
 APPROVED: "Approved",
 REJECTED: "Rejected",
};
const DEPARTMENT_LABEL: Record<(typeof DEPARTMENTS)[number], string> = {
 YARN: "Yarn Engineering",
 FABRIC: "Fabric Engineering",
 WET_PROCESS: "Wet Process Engineering",
 APPAREL: "Apparel Engineering",
};

const ROLE_TONE: Record<UserRole, string> = {
 STUDENT: "bg-surface text-ink-secondary",
 CR: "bg-accent-soft text-navy",
 ADMIN: "bg-navy text-canvas",
};
const STATUS_TONE: Record<UserStatus, string> = {
 PENDING: "bg-amber-50 text-amber-800",
 APPROVED: "bg-emerald-50 text-emerald-800",
 REJECTED: "bg-claret/10 text-claret",
};

interface Filters {
 search: string;
 role: string;
 status: string;
 department: string;
 batch: string;
}

const EMPTY_FILTERS: Filters = {
 search: "",
 role: "",
 status: "",
 department: "",
 batch: "",
};

function departmentLabel(value: string | null | undefined): string {
 if (!value) return "";
 return DEPARTMENT_LABEL[value as (typeof DEPARTMENTS)[number]] ?? value;
}

function userBatchSummary(user: AdminUser): string {
 if (user.cohort) {
  return `${departmentLabel(user.cohort.department)} — ${user.cohort.batchLabel}`;
 }
 const department = departmentLabel(user.department);
 if (department && user.batchLabel) return `${department} — ${user.batchLabel}`;
 return department || user.batchLabel || "—";
}

export default function AdminUsersPage() {
 const { toast } = useToast();
 const [items, setItems] = useState<AdminUser[]>([]);
 const [cohorts, setCohorts] = useState<AdminCohort[]>([]);
 const [page, setPage] = useState(1);
 const [totalPages, setTotalPages] = useState(1);
 const [total, setTotal] = useState(0);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
 const [filters, setFilters] = useState<Filters | null>(null);
 const [editing, setEditing] = useState<AdminUser | null>(null);
 const [formRole, setFormRole] = useState<UserRole>("STUDENT");
 const [formStatus, setFormStatus] = useState<UserStatus>("PENDING");
 const [formCohortId, setFormCohortId] = useState("");
 const [formRejectedReason, setFormRejectedReason] = useState("");
 const [saving, setSaving] = useState(false);
 const [modalError, setModalError] = useState<string | null>(null);

 useEffect(() => {
  // Overview links arrive with a status filter, e.g. /admin/users?status=PENDING.
  // Read the URL after the first await so the effect does not update state
  // synchronously during render/hydration.
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   const params = new URLSearchParams(window.location.search);
   const initial: Filters = {
    search: params.get("search")?.trim() ?? "",
    role: params.get("role") ?? "",
    status: params.get("status") ?? "",
    department: params.get("department") ?? "",
    batch: params.get("batch") ?? "",
   };
   setDraft(initial);
   setFilters(initial);
  })();
  return () => {
   active = false;
  };
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const response = await api.get<{ items: AdminCohort[] }>("/admin/cohorts");
    if (active) setCohorts(response.items);
   } catch {
    // Cohort options are optional for rendering the table.
   }
  })();
  return () => {
   active = false;
  };
 }, []);

 const fetchUsers = useCallback(async () => {
  if (!filters) return null;
  try {
   const params = new URLSearchParams({ page: String(page), limit: "20" });
   if (filters.search.trim()) params.set("search", filters.search.trim());
   if (filters.role) params.set("role", filters.role);
   if (filters.status) params.set("status", filters.status);
   if (filters.department) params.set("department", filters.department);
   if (filters.batch.trim()) params.set("batch", filters.batch.trim());
   const response = await api.get<Paginated<AdminUser>>(`/admin/users?${params.toString()}`);
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null, error: errorMessage(cause) };
  }
 }, [page, filters]);

 useEffect(() => {
  if (!filters) return;
  let active = true;
  void (async () => {
   const result = await fetchUsers();
   if (!active || !result) return;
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
  return () => {
   active = false;
  };
 }, [fetchUsers, filters]);

 function applyFilters(event: FormEvent) {
  event.preventDefault();
  setPage(1);
  setFilters({ ...draft });
  setLoading(true);
 }

 function resetFilters() {
  setDraft(EMPTY_FILTERS);
  setFilters(EMPTY_FILTERS);
  setPage(1);
  setLoading(true);
 }

 function openEdit(user: AdminUser) {
  setModalError(null);
  setFormRole(user.role);
  setFormStatus(user.status);
  setFormCohortId(user.cohortId ?? "");
  setFormRejectedReason(user.rejectedReason ?? "");
  setEditing(user);
 }

 async function saveUser(event: FormEvent) {
  event.preventDefault();
  if (!editing) return;
  setSaving(true);
  setModalError(null);
  try {
   const effectiveRole: UserRole = formRole === "CR" && formStatus !== "APPROVED" ? "STUDENT" : formRole;
   const response = await api.patch<{ item: AdminUser }>(`/admin/users/${editing.id}`, {
    role: effectiveRole,
    status: formStatus,
    cohortId: formCohortId || null,
    rejectedReason: formStatus === "REJECTED" ? formRejectedReason.trim() : null,
   });
   setItems((previous) => previous.map((entry) => (entry.id === response.item.id ? response.item : entry)));
   setEditing(null);
   toast(
    formStatus === "APPROVED"
     ? `Saved changes for ${response.item.email}. They are now a club member automatically.`
     : `Saved changes for ${response.item.email}.`,
    "success",
   );
   const refreshed = await fetchUsers();
   if (refreshed?.response) {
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
    <p className={MICRO_LABEL}>People</p>
    <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">Students &amp; Accounts</h1>
    <p className="mt-1 max-w-[75ch] text-[13px] leading-6 text-ink-secondary">
     Search and manage everyone who has signed in with Google. All STEC
     students are club members by default: approving a new student
     automatically makes them a club member. You can change a
     person&apos;s role, approval status, and batch here. The last
     approved admin can&apos;t be removed by accident.
    </p>
   </div>

   <form onSubmit={applyFilters} className="grid gap-3 border border-hairline bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
    <label className="lg:col-span-2">
     <span className={cn(MICRO_LABEL, "mb-1.5 block")}>Search Students &amp; Accounts</span>
     <input value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} placeholder="Search by name, email or student ID" className={INPUT_CLASS} />
    </label>
    <SelectField label="Role" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })}>
     <option value="">All Roles</option>{ROLES.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
    </SelectField>
    <SelectField label="Approval Status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
     <option value="">All Statuses</option>{STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}
    </SelectField>
    <SelectField label="Department" value={draft.department} onChange={(e) => setDraft({ ...draft, department: e.target.value })}>
     <option value="">All Departments</option>{DEPARTMENTS.map((dept) => <option key={dept} value={dept}>{DEPARTMENT_LABEL[dept]}</option>)}
    </SelectField>
    <TextField label="Batch Number" value={draft.batch} onChange={(e) => setDraft({ ...draft, batch: e.target.value })} placeholder="Example: 1 or 2" />
    <div className="flex items-center gap-2 lg:col-span-6">
     <Button type="submit" variant="primary" size="sm">Apply Filters</Button>
     <Button variant="ghost" size="sm" onClick={resetFilters}>Reset</Button>
     <span className="ml-auto text-xs text-ink-muted">{total} account{total === 1 ? "" : "s"}</span>
    </div>
   </form>

   {error ? <Notice tone="error">{error}</Notice> : null}

   <div className="overflow-x-auto border border-hairline bg-canvas">
    {loading ? (
     <div className="space-y-2 p-4" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse bg-surface/60" />)}</div>
    ) : items.length === 0 ? (
     <div className="arch-grid px-6 py-14 text-center">
      <p className={MICRO_LABEL}>No accounts found</p>
      <p className="mx-auto mt-2 max-w-[48ch] text-sm text-ink-secondary">People appear here after signing in with Google. Try clearing or changing the filters.</p>
     </div>
    ) : (
     <table className="w-full min-w-[980px] border-collapse text-left text-[13px]">
      <thead>
       <tr className="border-b border-hairline bg-canvas-alt">
        {["Name & Email", "Role", "Approval Status", "Batch", "Student ID", "Club Member", "Actions"].map((heading) => (
         <th key={heading} className="px-4 py-2.5 text-[11px] font-medium text-ink-muted">{heading}</th>
        ))}
       </tr>
      </thead>
      <tbody>
       {items.map((user) => (
        <tr key={user.id} className="border-b border-hairline align-top last:border-b-0">
         <td className="px-4 py-3">
          <p className="font-medium text-ink">{user.name || "(No name)"}</p>
          <p className="text-xs text-ink-muted">{user.email}</p>
         </td>
         <td className="px-4 py-3"><span className={cn("inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium", ROLE_TONE[user.role])}>{ROLE_LABEL[user.role]}</span></td>
         <td className="px-4 py-3">
          <span className={cn("inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium", STATUS_TONE[user.status])}>{STATUS_LABEL[user.status]}</span>
          {user.status === "PENDING" && user.pendingChangeSummary ? (
           <p className="mt-1.5 max-w-[28ch] text-[11px] leading-5 text-ink-secondary">
            {user.pendingChangeSummary}
           </p>
          ) : null}
         </td>
         <td className="px-4 py-3 text-ink-secondary">{userBatchSummary(user)}</td>
         <td className="px-4 py-3 font-mono text-xs text-ink-secondary">{user.studentId || "Not set"}</td>
         <td className="px-4 py-3 text-ink-secondary">{user.status === "APPROVED" ? "Yes, automatically" : "No"}</td>
         <td className="px-4 py-3"><Button size="sm" variant="secondary" onClick={() => openEdit(user)}>Edit</Button></td>
        </tr>
       ))}
      </tbody>
     </table>
    )}
   </div>

   {totalPages > 1 ? (
    <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
     <Button variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => { setPage((p) => Math.max(1, p - 1)); setLoading(true); }}>← Previous Page</Button>
     <span className="tabular-nums">Page {page} of {totalPages}</span>
     <Button variant="secondary" size="sm" disabled={page >= totalPages || loading} onClick={() => { setPage((p) => Math.min(totalPages, p + 1)); setLoading(true); }}>Next Page →</Button>
    </div>
   ) : null}

   <CinemaModal
    open={editing !== null}
    onClose={() => { if (!saving) setEditing(null); }}
    title="Edit Student Account"
    description={editing ? `${editing.name} — ${editing.email} — ${ROLE_LABEL[editing.role]} — ${STATUS_LABEL[editing.status]} — ${userBatchSummary(editing)}` : undefined}
    maxWidthClass="max-w-lg"
   >
    {editing ? (
     <form onSubmit={saveUser} className="space-y-4">
      {modalError ? <Notice tone="error">{modalError}</Notice> : null}
      <div className="grid gap-4 sm:grid-cols-2">
       <SelectField label="Role" value={formRole} onChange={(e) => setFormRole(e.target.value as UserRole)} hint="Choosing CR makes this person the Class Representative for their batch and changes the previous CR back to a student.">
        {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
       </SelectField>
       <SelectField label="Approval Status" value={formStatus} onChange={(e) => setFormStatus(e.target.value as UserStatus)} hint="Approving automatically makes them a club member. A CR must be approved first.">
        {STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}
       </SelectField>
       <SelectField className="sm:col-span-2" label="Batch" value={formCohortId} onChange={(e) => setFormCohortId(e.target.value)} hint="Used to place the student in the right class routine and study links.">
        <option value="">No Batch</option>
        {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{DEPARTMENT_LABEL[cohort.department]} — {cohort.batchLabel} — {cohort.activeLevelTerm || "Level/term not set"}{cohort.isActive ? "" : " (inactive)"}</option>)}
       </SelectField>
      </div>
      {formStatus === "REJECTED" ? (
       <TextField label="Reason for Rejection (shown to the student)" value={formRejectedReason} onChange={(e) => setFormRejectedReason(e.target.value)} maxLength={500} placeholder="Example: Student ID could not be verified." />
      ) : null}
      {editing.status === "PENDING" && editing.pendingChangeSummary ? (
       <p className="rounded-lg bg-surface px-3.5 py-3 text-xs leading-5 text-ink-secondary">
        Requested change: {editing.pendingChangeSummary}
       </p>
      ) : null}
      <p className="rounded-lg bg-surface px-3.5 py-3 text-xs leading-5 text-ink-secondary">
       All STEC students are club members by default. Approving this
       account automatically makes them a club member, with no separate
       application or fee.
      </p>
      {editing.role === "CR" && formRole !== "CR" ? <p className="text-xs leading-5 text-ink-muted">Saving this change will make them a regular student and their batch will be left without a CR.</p> : null}
      {editing.role === "ADMIN" ? <p className="text-xs leading-5 text-ink-muted">You can&apos;t demote, reject or delete the last approved admin.</p> : null}
      <div className="flex justify-end gap-2 pt-2">
       <Button variant="secondary" disabled={saving} onClick={() => setEditing(null)}>Cancel</Button>
       <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving..." : "Save Changes"}</Button>
      </div>
     </form>
    ) : null}
   </CinemaModal>
  </div>
 );
}
