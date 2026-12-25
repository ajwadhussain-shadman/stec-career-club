"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { INPUT_CLASS, Notice } from "@/components/admin/ui";
import { RoutineManager } from "@/components/routine/RoutineManager";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { PortalLoading } from "@/components/portal/PortalUi";
import type { AdminCohort } from "@/types/admin";

const DEPARTMENT_LABEL: Record<AdminCohort["department"], string> = {
 YARN: "Yarn",
 FABRIC: "Fabric",
 WET_PROCESS: "Wet Process",
 APPAREL: "Apparel",
};

export default function AdminRoutinesPage() {
 const [cohorts, setCohorts] = useState<AdminCohort[]>([]);
 const [cohortId, setCohortId] = useState("");
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   try {
    const response = await api.get<{ items: AdminCohort[] }>("/admin/cohorts");
    if (!active) return;
    setCohorts(response.items);
    const first =
     response.items.find((cohort) => cohort.isActive) ?? response.items[0];
    if (first) setCohortId(first.id);
    setError(null);
   } catch (cause) {
    if (!active) return;
    setError(errorMessage(cause));
   } finally {
    if (active) setLoading(false);
   }
  })();
  return () => {
   active = false;
  };
 }, []);

 if (loading) return <PortalLoading label="Loading class routines" />;

 if (cohorts.length === 0) {
  return (
   <div className="space-y-5">
    <div>
     <h1 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink">
      Class Routine
     </h1>
     <p className="mt-1 max-w-[72ch] text-[13px] leading-6 text-ink-secondary">
      Confirm each day&apos;s real classes before night and upload the official
      routine photo for reference.
     </p>
    </div>
    <div className="arch-grid border border-hairline px-6 py-12 text-center">
     <p className="text-sm font-medium text-ink-secondary">No batches yet</p>
     <p className="mx-auto mt-2 max-w-[48ch] text-sm leading-6 text-ink-secondary">
      Add a batch on the Batches &amp; Departments page first. Then you can
      confirm its classes and add its official routine reference here.
     </p>
     <Link
      href="/admin/cohorts"
      className="mt-4 inline-flex rounded-lg bg-navy px-4 py-2 text-[13px] font-semibold text-canvas transition-colors hover:bg-navy-hover"
     >
      Open Batches &amp; Departments →
     </Link>
    </div>
   </div>
  );
 }

 const batchPicker = (
  <label className="min-w-[240px]">
   <span className="mb-1.5 block text-[13px] font-medium text-ink-secondary">
    Batch
   </span>
   <select
    value={cohortId}
    onChange={(event) => setCohortId(event.target.value)}
    className={cn(INPUT_CLASS, "appearance-auto")}
   >
    {cohorts.map((item) => (
     <option key={item.id} value={item.id}>
      {DEPARTMENT_LABEL[item.department]} — {item.batchLabel}
      {item.isActive ? "" : " (inactive)"}
     </option>
    ))}
   </select>
  </label>
 );

 return (
  <div className="space-y-4">
   {error ? <Notice tone="error">{error}</Notice> : null}
   {cohortId ? (
    <RoutineManager
     key={cohortId}
     mode="admin"
     cohortId={cohortId}
     batchPicker={batchPicker}
    />
   ) : null}
  </div>
 );
}
