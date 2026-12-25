"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Button, MICRO_LABEL, Notice, SectionCard } from "@/components/admin/ui";
import { useToast } from "@/components/admin/Toast";
import { api, errorMessage } from "@/lib/api";
import { formatDhakaDateTime } from "@/lib/dhakaTime";
import type { OverviewData } from "@/types/admin";

const KPI_DEFS: Array<{ key: keyof OverviewData["kpis"]; label: string; href: string }> = [
 { key: "totalUsers", label: "Total Students & Accounts", href: "/admin/users" },
 { key: "pendingStudents", label: "New Sign-Ups Waiting", href: "/admin/users?status=PENDING" },
 { key: "activeCohorts", label: "Active Batches", href: "/admin/cohorts" },
 { key: "pendingDonations", label: "Donations Waiting to Check", href: "/admin/donations" },
 { key: "pendingEventProposals", label: "Event Ideas Waiting for Approval", href: "/admin/content" },
 { key: "flaggedDriveLinks", label: "Study Links Needing a New Link", href: "/admin/resources?needsCheck=true" },
 { key: "activeMediaAssets", label: "Photos Shown on Website", href: "/admin/content" },
];

export default function AdminOverviewPage() {
 const { toast } = useToast();
 const [data, setData] = useState<OverviewData | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [confirmSeed, setConfirmSeed] = useState(false);
 const [seeding, setSeeding] = useState(false);

 const fetchOverview = useCallback(async () => {
  try {
   return { data: await api.get<OverviewData>("/admin/overview"), error: null as string | null };
  } catch (cause) {
   return { data: null as OverviewData | null, error: errorMessage(cause) };
  }
 }, []);

 const reload = useCallback(async () => {
  setLoading(true);
  setError(null);
  const result = await fetchOverview();
  if (result.data) setData(result.data);
  else setError(result.error);
  setLoading(false);
 }, [fetchOverview]);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await fetchOverview();
   if (!active) return;
   if (result.data) setData(result.data);
   else setError(result.error);
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [fetchOverview]);

 async function runBaselineSeed() {
  setSeeding(true);
  try {
   const result = await api.post<{ success: boolean; seeded: { cohortsCreated: number; eventsCreated: number; partnersCreated: number } }>(
    "/admin/seed/baseline",
    {},
   );
   toast(
    `Done: added ${result.seeded.cohortsCreated} batches, ${result.seeded.eventsCreated} events and ${result.seeded.partnersCreated} partners. Existing records were left alone.`,
    "success",
   );
   setConfirmSeed(false);
   await reload();
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSeeding(false);
  }
 }

 return (
  <div className="space-y-6">
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div>
     <p className={MICRO_LABEL}>At a Glance</p>
     <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">Club Dashboard</h1>
     <p className="mt-1 max-w-[70ch] text-[13px] leading-6 text-ink-secondary">
      See what needs your attention and jump straight to the right
      section. Everything here updates as soon as you make changes.
     </p>
    </div>
    <div className="flex flex-wrap items-center gap-2">
     <Button variant="secondary" onClick={() => void reload()} disabled={loading}>
      Refresh
     </Button>
     <Button variant="secondary" onClick={() => setConfirmSeed(true)} disabled={seeding}>
      Add Default Batches &amp; Starter Info
     </Button>
    </div>
   </div>

   {error ? <Notice tone="error">{error}</Notice> : null}

   {loading && !data ? (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
     {Array.from({ length: 7 }).map((_, index) => (
      <div key={index} className="h-24 animate-pulse border border-hairline bg-surface/60" />
     ))}
    </div>
   ) : data ? (
    <>
     <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {KPI_DEFS.map((def) => (
       <Link
        key={def.key}
        href={def.href}
        className="group border border-hairline bg-canvas p-5 transition-colors hover:border-line-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
       >
        <p className="text-xs font-medium text-ink-muted">
         {def.label}
        </p>
        <p className="mt-3 font-display text-4xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
         {data.kpis[def.key]}
        </p>
        <p className="mt-2 text-xs text-ink-muted">
         Open <span className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
        </p>
       </Link>
      ))}
     </div>

     <SectionCard
      title="Recent Activity"
      description="The newest 10 changes made in the admin panel."
      actions={
       <Link href="/admin/audit-logs" className="text-[13px] font-medium text-ink-secondary underline decoration-line-strong underline-offset-4 hover:text-ink">
        View All Activity
       </Link>
      }
     >
      {data.latestAuditLogs.length === 0 ? (
       <p className="text-sm text-ink-muted">No activity yet. Changes you make in the admin panel will appear here.</p>
      ) : (
       <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
         <thead>
          <tr className="border-b border-hairline">
           <th className="py-2 pr-4 text-[11px] font-medium text-ink-muted">When (Bangladesh Time)</th>
           <th className="py-2 pr-4 text-[11px] font-medium text-ink-muted">Action</th>
           <th className="py-2 text-[11px] font-medium text-ink-muted">What Happened</th>
          </tr>
         </thead>
         <tbody>
          {data.latestAuditLogs.map((entry) => (
           <tr key={entry.id} className="border-b border-hairline last:border-b-0">
            <td className="whitespace-nowrap py-2.5 pr-4 tabular-nums text-ink-muted">{formatDhakaDateTime(entry.createdAt)}</td>
            <td className="whitespace-nowrap py-2.5 pr-4 font-mono text-xs text-ink">{entry.action}</td>
            <td className="py-2.5 leading-6 text-ink-secondary">{entry.summary}</td>
           </tr>
          ))}
         </tbody>
        </table>
       </div>
      )}
     </SectionCard>
    </>
   ) : null}

   <ConfirmDialog
    open={confirmSeed}
    title="Add Default Batches & Starter Info?"
    message="Safe to click once: this adds the 4 departments, Batches 1–2 (8 active batches), and starter events and partners. Existing records are never overwritten."
    confirmLabel="Add Default Batches & Starter Info"
    busy={seeding}
    onCancel={() => {
     if (!seeding) setConfirmSeed(false);
    }}
    onConfirm={() => void runBaselineSeed()}
   />
  </div>
 );
}
