"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/Toast";
import { notifyAccountChanged } from "@/lib/accountEvents";
import { api, errorMessage } from "@/lib/api";
import {
 cohortOptionLabel,
 cohortsForDepartment,
 departmentsFromCohorts,
 fetchActiveCohorts,
} from "@/lib/cohorts";
import { cn } from "@/lib/cn";
import { departmentLabel } from "@/lib/portal";
import type { AccountUser, CohortOption } from "@/types/api";
import {
 PORTAL_INPUT,
 PORTAL_LABEL,
 PORTAL_PRIMARY_BUTTON,
 PORTAL_SECONDARY_BUTTON,
} from "./PortalUi";

function initialSelection(user: AccountUser, cohorts: CohortOption[]) {
 const current = user.cohortId
  ? cohorts.find((cohort) => cohort.id === user.cohortId) ?? null
  : null;
 const matched =
  current ??
  cohorts.find(
   (cohort) =>
    cohort.department === user.department &&
    cohort.batchLabel === user.batchLabel,
  ) ??
  null;
 const departments = departmentsFromCohorts(cohorts);
 const department = current
  ? current.department
  : matched
   ? matched.department
   : departments.find((item) => item === user.department) ?? departments[0] ?? "";
 const list = cohortsForDepartment(cohorts, department);
 return {
  department,
  cohortId: current?.id ?? matched?.id ?? list[0]?.id ?? "",
 };
}

function StudentProfileSummary({ user }: { user: AccountUser }) {
 return (
  <dl className="grid gap-4 text-sm sm:grid-cols-3">
   <div>
    <dt className="text-ink-muted">Department</dt>
    <dd className="mt-1 font-medium text-ink">
     {departmentLabel(user.department) || "Not set yet"}
    </dd>
   </div>
   <div>
    <dt className="text-ink-muted">Batch</dt>
    <dd className="mt-1 font-medium text-ink">
     {user.batchLabel || "Not set yet"}
    </dd>
   </div>
   <div>
    <dt className="text-ink-muted">Student ID</dt>
    <dd className="mt-1 font-medium tabular-nums text-ink">
     {user.studentId || "Not set yet"}
    </dd>
   </div>
  </dl>
 );
}

export function CohortUpdateForm({
 user,
 showSummary = true,
 className,
}: {
 user: AccountUser;
 showSummary?: boolean;
 className?: string;
}) {
 const { toast } = useToast();
 const role = user.role ?? "STUDENT";
 const isStudent = role === "STUDENT";
 const initial = initialSelection(user, []);
 const [cohorts, setCohorts] = useState<CohortOption[]>([]);
 const [loadingCohorts, setLoadingCohorts] = useState(isStudent);
 const [cohortsError, setCohortsError] = useState<string | null>(null);
 const [department, setDepartment] = useState<string>(initial.department);
 const [cohortId, setCohortId] = useState(initial.cohortId);
 const [studentId, setStudentId] = useState(user.studentId ?? "");
 const [formError, setFormError] = useState<string | null>(null);
 const [confirmOpen, setConfirmOpen] = useState(false);
 const [saving, setSaving] = useState(false);

 const loadCohorts = useCallback(async () => {
  setLoadingCohorts(true);
  setCohortsError(null);
  try {
   const items = await fetchActiveCohorts();
   setCohorts(items);
   const next = initialSelection(user, items);
   setDepartment(next.department);
   setCohortId(next.cohortId);
  } catch (cause) {
   setCohortsError(errorMessage(cause));
  } finally {
   setLoadingCohorts(false);
  }
 }, [user]);

 useEffect(() => {
  if (!isStudent) return;
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   await loadCohorts();
  })();
  return () => {
   active = false;
  };
 }, [isStudent, loadCohorts]);

 const departments = useMemo(() => departmentsFromCohorts(cohorts), [cohorts]);
 const batchOptions = useMemo(
  () => cohortsForDepartment(cohorts, department),
  [cohorts, department],
 );
 const selectedCohort = useMemo(
  () => cohorts.find((cohort) => cohort.id === cohortId) ?? null,
  [cohorts, cohortId],
 );

 function changeDepartment(value: string) {
  const first = cohorts.find((cohort) => cohort.department === value);
  setDepartment(value);
  setCohortId(first?.id ?? "");
  setFormError(null);
 }

 function submitForm(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  setFormError(null);
  if (!selectedCohort) {
   setFormError("Choose your Department and Batch.");
   return;
  }
  setConfirmOpen(true);
 }

 async function saveChange() {
  if (!selectedCohort || saving) return;
  setSaving(true);
  setFormError(null);
  try {
   const payload: { cohortId: string; studentId?: string } = {
    cohortId: selectedCohort.id,
   };
   const normalizedStudentId = studentId.trim().toUpperCase();
   if (normalizedStudentId) payload.studentId = normalizedStudentId;
   await api.patch("/me/cohort", payload);
   setConfirmOpen(false);
   setSaving(false);
   toast(
    "Updated. Waiting for your new batch's CR or an Admin to approve your account.",
    "success",
   );
   notifyAccountChanged();
  } catch (cause) {
   setConfirmOpen(false);
   setSaving(false);
   setFormError(errorMessage(cause));
  }
 }

 if (role === "CR") {
  return (
   <div className={className}>
    {showSummary ? <StudentProfileSummary user={user} /> : null}
    <p className={cn("text-[13px] leading-6 text-ink-secondary", showSummary && "mt-4")}>
     As the CR for this batch, ask an Admin if you need to move to a
     different batch.
    </p>
    <div className="mt-4">
     <Link href="/cr/students" className={PORTAL_SECONDARY_BUTTON}>
      Approve Student Batch Changes
     </Link>
    </div>
   </div>
  );
 }

 if (role === "ADMIN") {
  return (
   <div className={className}>
    {showSummary ? <StudentProfileSummary user={user} /> : null}
    <p className={cn("text-[13px] leading-6 text-ink-secondary", showSummary && "mt-4")}>
     Students update their own Department, Batch, and Student ID from this
     section, then wait for CR or Admin approval. Admin accounts manage
     batches inside Batches &amp; Departments.
    </p>
    <div className="mt-4 flex flex-wrap items-center gap-2">
     <Link href="/admin/users?status=PENDING" className={PORTAL_PRIMARY_BUTTON}>
      Open Students &amp; Accounts
     </Link>
     <Link href="/admin/cohorts" className={PORTAL_SECONDARY_BUTTON}>
      Open Batches &amp; Departments
     </Link>
    </div>
   </div>
  );
 }

 return (
  <div className={className}>
   {showSummary ? <StudentProfileSummary user={user} /> : null}

   <form
    onSubmit={submitForm}
    className={cn(
     "rounded-xl border border-hairline bg-canvas-alt p-4 sm:p-5",
     showSummary && "mt-5",
    )}
   >
    {cohortsError ? (
     <div>
      <p role="alert" className="text-sm leading-6 text-claret">
       {cohortsError}
      </p>
      <button
       type="button"
       onClick={() => void loadCohorts()}
       disabled={loadingCohorts}
       className={cn(PORTAL_SECONDARY_BUTTON, "mt-3")}
      >
       {loadingCohorts ? "Trying..." : "Try Again"}
      </button>
     </div>
    ) : loadingCohorts ? (
     <div className="space-y-3" aria-busy="true" aria-label="Loading batches">
      <div className="h-10 w-full rounded-lg bg-surface" />
      <div className="h-10 w-full rounded-lg bg-surface" />
     </div>
    ) : cohorts.length === 0 ? (
     <p className="rounded-lg border border-hairline bg-canvas px-3.5 py-3 text-sm leading-6 text-ink-secondary">
      No active Department and Batch choices are available right now. Ask the
      club team to add active batches, then try again.
     </p>
    ) : (
     <>
      <div className="grid gap-4 sm:grid-cols-2">
       <label>
        <span className={PORTAL_LABEL}>Department</span>
        <select
         value={department}
         onChange={(event) => changeDepartment(event.target.value)}
         className={cn(PORTAL_INPUT, "appearance-auto")}
         disabled={saving}
        >
         {departments.map((item) => (
          <option key={item} value={item}>
           {departmentLabel(item) || item}
          </option>
         ))}
        </select>
       </label>
       <label>
        <span className={PORTAL_LABEL}>Batch</span>
        <select
         value={cohortId}
         onChange={(event) => {
          setCohortId(event.target.value);
          setFormError(null);
         }}
         className={cn(PORTAL_INPUT, "appearance-auto")}
         disabled={saving}
        >
         {batchOptions.map((cohort) => (
          <option key={cohort.id} value={cohort.id}>
           {cohortOptionLabel(cohort)}
          </option>
         ))}
        </select>
       </label>
      </div>

      <label className="mt-4 block max-w-md">
       <span className={PORTAL_LABEL}>Student ID</span>
       <input
        type="text"
        maxLength={40}
        value={studentId}
        onChange={(event) => {
         setStudentId(event.target.value);
         setFormError(null);
        }}
        placeholder="Type your Student ID"
        className={PORTAL_INPUT}
        disabled={saving}
       />
      </label>

      {formError ? (
       <p role="alert" className="mt-3 text-sm leading-6 text-claret">
        {formError}
       </p>
      ) : null}

      <p className="mt-4 text-[13px] leading-6 text-ink-secondary">
       If you change your Department, Batch, or Student ID, your account will
       wait for approval from that batch&apos;s CR or an Admin before you can
       open Academics again.
      </p>

      <div className="mt-4">
       <button type="submit" disabled={saving} className={PORTAL_PRIMARY_BUTTON}>
        {saving ? "Saving..." : "Save & Send for Approval"}
       </button>
      </div>
     </>
    )}
   </form>

   <ConfirmDialog
    open={confirmOpen}
    title="Save Department, Batch, or Student ID?"
    message="If you change your department or batch, you will temporarily lose access to Academics until the CR of your new batch or an Admin approves your account. Do you want to continue?"
    confirmLabel="Continue"
    confirmVariant="primary"
    busy={saving}
    onCancel={() => {
     if (!saving) setConfirmOpen(false);
    }}
    onConfirm={() => void saveChange()}
   />
  </div>
 );
}
