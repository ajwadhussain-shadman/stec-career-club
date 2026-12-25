"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CinemaModal } from "@/components/admin/CinemaModal";
import { Button, CheckboxField, INPUT_CLASS, MICRO_LABEL, Notice, SelectField, TextField } from "@/components/admin/ui";
import { useToast } from "@/components/admin/Toast";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { AdminCohort, AdminUser, Department, Paginated } from "@/types/admin";

const DEPARTMENTS: Department[] = ["YARN", "FABRIC", "WET_PROCESS", "APPAREL"];
const DEPARTMENT_LABEL: Record<Department, string> = {
 YARN: "Yarn",
 FABRIC: "Fabric",
 WET_PROCESS: "Wet Process",
 APPAREL: "Apparel",
};
const ROLE_LABEL: Record<string, string> = {
 STUDENT: "Student",
 CR: "CR",
 ADMIN: "Admin",
};

type ModalState =
 | { mode: "new" }
 | { mode: "edit"; cohort: AdminCohort }
 | { mode: "handover"; cohort: AdminCohort }
 | null;

export default function AdminCohortsPage() {
 const { toast } = useToast();
 const [cohorts, setCohorts] = useState<AdminCohort[]>([]);
 const [approvedUsers, setApprovedUsers] = useState<AdminUser[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [modal, setModal] = useState<ModalState>(null);
 const [busy, setBusy] = useState(false);
 const [modalError, setModalError] = useState<string | null>(null);
 const [levelDrafts, setLevelDrafts] = useState<Record<string, string>>({});

 // Cohort form state
 const [department, setDepartment] = useState<Department>("YARN");
 const [batchNumber, setBatchNumber] = useState("1");
 const [batchLabel, setBatchLabel] = useState("");
 const [session, setSession] = useState("");
 const [activeLevelTerm, setActiveLevelTerm] = useState("");
 const [isActive, setIsActive] = useState(true);
 const [crUserId, setCrUserId] = useState("");

 const fetchData = useCallback(async () => {
  try {
   const [cohortResponse, userResponse] = await Promise.all([
    api.get<{ items: AdminCohort[] }>("/admin/cohorts"),
    api.get<Paginated<AdminUser>>("/admin/users?status=APPROVED&limit=50&page=1"),
   ]);
   return { cohorts: cohortResponse.items, users: userResponse.items, error: null as string | null };
  } catch (cause) {
   return { cohorts: [] as AdminCohort[], users: [] as AdminUser[], error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await fetchData();
   if (!active) return;
   if (result.error) setError(result.error);
   else { setCohorts(result.cohorts); setApprovedUsers(result.users); }
   setLoading(false);
  })();
  return () => { active = false; };
 }, [fetchData]);

 function replaceCohort(updated: AdminCohort) {
  setCohorts((previous) => previous.map((entry) => (entry.id === updated.id ? { ...entry, ...updated } : entry)));
 }

 function openNew() {
  setModalError(null);
  setDepartment("YARN"); setBatchNumber("1"); setBatchLabel(""); setSession(""); setActiveLevelTerm("L-1 T-1"); setIsActive(true);
  setModal({ mode: "new" });
 }

 function openEdit(cohort: AdminCohort) {
  setModalError(null);
  setDepartment(cohort.department); setBatchNumber(String(cohort.batchNumber)); setBatchLabel(cohort.batchLabel); setSession(cohort.session); setActiveLevelTerm(cohort.activeLevelTerm); setIsActive(cohort.isActive);
  setModal({ mode: "edit", cohort });
 }

 function openHandover(cohort: AdminCohort) {
  setModalError(null);
  setCrUserId(cohort.crUserId ?? "");
  setModal({ mode: "handover", cohort });
 }

 async function submitNew(event: FormEvent) {
  event.preventDefault();
  setBusy(true); setModalError(null);
  try {
   const response = await api.post<{ item: AdminCohort }>("/admin/cohorts", {
    department, batchNumber: Number(batchNumber), batchLabel: batchLabel.trim(), session: session.trim(), activeLevelTerm: activeLevelTerm.trim(), isActive,
   });
   setCohorts((previous) => [...previous, response.item]);
   setModal(null);
   toast(`Batch "${response.item.batchLabel}" added.`, "success");
  } catch (cause) {
   setModalError(errorMessage(cause));
  } finally {
   setBusy(false);
  }
 }

 async function submitEdit(event: FormEvent) {
  event.preventDefault();
  if (!modal || modal.mode !== "edit") return;
  setBusy(true); setModalError(null);
  try {
   const response = await api.patch<{ item: AdminCohort }>(`/admin/cohorts/${modal.cohort.id}`, {
    batchLabel: batchLabel.trim(), session: session.trim(), activeLevelTerm: activeLevelTerm.trim(), isActive,
   });
   replaceCohort(response.item);
   setModal(null);
   toast("Batch details saved.", "success");
  } catch (cause) {
   setModalError(errorMessage(cause));
  } finally {
   setBusy(false);
  }
 }

 async function submitHandover(event: FormEvent) {
  event.preventDefault();
  if (!modal || modal.mode !== "handover") return;
  setBusy(true); setModalError(null);
  try {
   const response = await api.patch<{ item: AdminCohort }>(`/admin/cohorts/${modal.cohort.id}`, { crUserId: crUserId || null });
   replaceCohort(response.item);
   setCohorts((previous) => previous.map((entry) => (entry.id === response.item.id ? { ...entry, ...response.item } : entry)));
   setModal(null);
   toast(
    crUserId
     ? "CR updated. The previous CR is now a student. Routines, class changes, study links and approvals were kept."
     : "CR removed. The previous CR is now a student. All batch records were kept.",
    "success",
   );
   // Refresh CR display names + approved users list.
   const refreshed = await fetchData();
   if (!refreshed.error) { setCohorts(refreshed.cohorts); setApprovedUsers(refreshed.users); }
  } catch (cause) {
   setModalError(errorMessage(cause));
  } finally {
   setBusy(false);
  }
 }

 async function saveLevelTerm(cohort: AdminCohort) {
  const next = (levelDrafts[cohort.id] ?? cohort.activeLevelTerm).trim();
  try {
   const response = await api.patch<{ item: AdminCohort }>(`/admin/cohorts/${cohort.id}`, { activeLevelTerm: next });
   replaceCohort(response.item);
   toast(`Current level and term saved for ${DEPARTMENT_LABEL[cohort.department]} — ${cohort.batchLabel}.`, "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  }
 }

 async function toggleActive(cohort: AdminCohort) {
  try {
   const response = await api.patch<{ item: AdminCohort }>(`/admin/cohorts/${cohort.id}`, { isActive: !cohort.isActive });
   replaceCohort(response.item);
   toast(response.item.isActive ? "Batch activated." : "Batch deactivated. All records are kept.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  }
 }

 const batchNumbers = [...new Set(cohorts.map((cohort) => cohort.batchNumber))].sort((a, b) => a - b);

 return (
  <div className="space-y-6">
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div>
     <p className={MICRO_LABEL}>Batches &amp; Departments</p>
     <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">Batches &amp; Departments</h1>
     <p className="mt-1 max-w-[75ch] text-[13px] leading-6 text-ink-secondary">
      Manage each department and batch separately. Every batch has one CR
      (Class Representative). Changing the CR makes the old CR a regular
      student and gives the new CR access to this batch. Routines, class
      changes, study links and student approvals stay with the batch.
      If a batch is no longer used, deactivate it — nothing is deleted.
     </p>
    </div>
    <Button variant="primary" onClick={openNew}>+ Add Batch</Button>
   </div>

   {error ? <Notice tone="error">{error}</Notice> : null}

   {loading ? (
    <div className="grid gap-3 sm:grid-cols-2" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="h-44 animate-pulse border border-hairline bg-surface/60" />)}</div>
   ) : cohorts.length === 0 ? (
    <div className="arch-grid border border-hairline px-6 py-14 text-center">
     <p className={MICRO_LABEL}>No batches yet</p>
     <p className="mx-auto mt-2 max-w-[48ch] text-sm leading-6 text-ink-secondary">
      Click <strong>+ Add Batch</strong> to create one, or click{" "}
      <strong>Add Default Batches &amp; Starter Info</strong> on the
      Overview page to add the 8 starting batches.
     </p>
    </div>
   ) : (
    batchNumbers.map((batchNumberValue) => (
     <section key={batchNumberValue} className="space-y-3">
      <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-ink">
       Batch {String(batchNumberValue).padStart(2, "0")}
       <span className="ml-2 font-sans text-xs font-normal text-ink-muted">{cohorts.find((c) => c.batchNumber === batchNumberValue)?.batchLabel}</span>
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
       {cohorts.filter((cohort) => cohort.batchNumber === batchNumberValue).map((cohort) => (
        <article key={cohort.id} className={cn("border bg-canvas p-5", cohort.isActive ? "border-hairline" : "border-dashed border-line-strong")}>
         <div className="flex items-start justify-between gap-3">
          <div>
           <p className="text-xs font-medium text-navy">{DEPARTMENT_LABEL[cohort.department]}</p>
           <h3 className="mt-1 font-display text-xl font-semibold tracking-[-0.015em] text-ink">{cohort.batchLabel}</h3>
           <p className="mt-0.5 text-xs text-ink-muted">{cohort.session ? `Session: ${cohort.session}` : "Session not set"} — {cohort.isActive ? "Active" : "Inactive"}</p>
          </div>
          <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium", cohort.isActive ? "bg-emerald-50 text-emerald-800" : "bg-surface text-ink-muted")}>{cohort.isActive ? "Active" : "Inactive"}</span>
         </div>

         <div className="mt-4 border-t border-hairline pt-4">
          <p className={MICRO_LABEL}>Current Level &amp; Term</p>
          <div className="mt-1.5 flex gap-2">
           <input aria-label={`Current level and term for ${DEPARTMENT_LABEL[cohort.department]} ${cohort.batchLabel}`} value={levelDrafts[cohort.id] ?? cohort.activeLevelTerm} onChange={(e) => setLevelDrafts((prev) => ({ ...prev, [cohort.id]: e.target.value }))} className={cn(INPUT_CLASS, "py-1.5 text-[13px]")} placeholder="Example: L-1 T-1" />
           <Button size="sm" variant="secondary" disabled={(levelDrafts[cohort.id] ?? cohort.activeLevelTerm) === cohort.activeLevelTerm} onClick={() => void saveLevelTerm(cohort)}>Save Level &amp; Term</Button>
          </div>
         </div>

         <div className="mt-4 border-t border-hairline pt-4">
          <p className={MICRO_LABEL}>Class Representative (CR)</p>
          {cohort.crUser ? (
           <p className="mt-1 text-sm text-ink"><span className="font-medium">{cohort.crUser.name}</span> <span className="text-xs text-ink-muted">{cohort.crUser.email}</span></p>
          ) : (
           <p className="mt-1 text-sm text-ink-muted">{cohort.crUserId ? "CR assigned" : "No CR assigned yet. New students in this batch will wait until a CR is assigned."}</p>
          )}
         </div>

         <div className="mt-4 flex flex-wrap gap-2 border-t border-hairline pt-4">
          <Button size="sm" variant="secondary" onClick={() => openHandover(cohort)}>{cohort.crUserId ? "Assign / Change CR" : "Assign CR"}</Button>
          <Button size="sm" variant="secondary" onClick={() => openEdit(cohort)}>Edit Batch</Button>
          <Button size="sm" variant="ghost" onClick={() => void toggleActive(cohort)}>{cohort.isActive ? "Deactivate Batch" : "Activate Batch"}</Button>
         </div>
        </article>
       ))}
      </div>
     </section>
    ))
   )}

   <CinemaModal open={modal !== null && (modal.mode === "new" || modal.mode === "edit")} onClose={() => { if (!busy) setModal(null); }} title={modal?.mode === "edit" ? `Edit Batch: ${DEPARTMENT_LABEL[modal.cohort.department]} — ${modal.cohort.batchLabel}` : "Add Batch"} maxWidthClass="max-w-lg">
    <form onSubmit={modal?.mode === "edit" ? submitEdit : submitNew} className="space-y-4">
     {modalError ? <Notice tone="error">{modalError}</Notice> : null}
     <div className="grid gap-4 sm:grid-cols-2">
      <SelectField label="Department" value={department} disabled={modal?.mode === "edit"} onChange={(e) => setDepartment(e.target.value as Department)}>
       {DEPARTMENTS.map((value) => <option key={value} value={value}>{DEPARTMENT_LABEL[value]}</option>)}
      </SelectField>
      <TextField label="Batch Number" type="number" min={1} max={99} value={batchNumber} disabled={modal?.mode === "edit"} onChange={(e) => setBatchNumber(e.target.value)} required hint="Each batch number can be used once per department." />
      <TextField className="sm:col-span-2" label="Batch Name" value={batchLabel} onChange={(e) => setBatchLabel(e.target.value)} maxLength={80} placeholder="Example: Batch 01 (2024-25)" required />
      <TextField label="Year / Session" value={session} onChange={(e) => setSession(e.target.value)} maxLength={40} placeholder="Example: 2024-25" />
      <TextField label="Current Level & Term" value={activeLevelTerm} onChange={(e) => setActiveLevelTerm(e.target.value)} maxLength={40} placeholder="Example: L-1 T-1" hint="Example: L-1 T-1" />
     </div>
     <CheckboxField label="Active Batch" hint="Uncheck to hide this batch without deleting any records." checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
     <div className="flex justify-end gap-2 pt-2">
      <Button variant="secondary" disabled={busy} onClick={() => setModal(null)}>Cancel</Button>
      <Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving..." : modal?.mode === "edit" ? "Save Batch" : "Create Batch"}</Button>
     </div>
    </form>
   </CinemaModal>

   <CinemaModal open={modal !== null && modal.mode === "handover"} onClose={() => { if (!busy) setModal(null); }} title="Assign / Change CR" description="Pick who will be the Class Representative (CR) for this batch. The old CR becomes a regular student, and the new CR gets access to this batch. Routines, class changes, study links and student approvals stay the same." maxWidthClass="max-w-lg">
    {modal && modal.mode === "handover" ? (
     <form onSubmit={submitHandover} className="space-y-4">
      {modalError ? <Notice tone="error">{modalError}</Notice> : null}
      <div className="border border-hairline bg-canvas-alt p-3.5 text-sm">
       <p className="font-medium text-ink">{DEPARTMENT_LABEL[modal.cohort.department]} — {modal.cohort.batchLabel}</p>
       <p className="mt-1 text-xs text-ink-muted">Current CR: {modal.cohort.crUser?.name || modal.cohort.crUserId || "None"}</p>
      </div>
      <SelectField label="New Class Representative (CR)" value={crUserId} onChange={(e) => setCrUserId(e.target.value)} hint="Choose “No CR (remove CR)” to remove the current CR and make them a student again.">
       <option value="">No CR (remove CR)</option>
       {approvedUsers.filter((user) => user.role !== "ADMIN").map((user) => (
        <option key={user.id} value={user.id}>{user.name} — {user.email} ({ROLE_LABEL[user.role] ?? user.role}{user.cohort ? ` — ${DEPARTMENT_LABEL[user.cohort.department]} ${user.cohort.batchLabel}` : " — no batch"})</option>
       ))}
      </SelectField>
      <p className="text-xs leading-5 text-ink-muted">If this person is already a CR for another batch, that batch will be left without a CR. Routines, study links and approvals are never moved.</p>
      <div className="flex justify-end gap-2 pt-2">
       <Button variant="secondary" disabled={busy} onClick={() => setModal(null)}>Cancel</Button>
       <Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving..." : crUserId ? "Save CR" : "Remove CR"}</Button>
      </div>
     </form>
    ) : null}
   </CinemaModal>
  </div>
 );
}
