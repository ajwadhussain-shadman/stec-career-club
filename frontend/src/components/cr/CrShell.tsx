"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { APP_NAME, DHAKA_TIME_ZONE } from "@/config/site";
import { api, errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { crCohortLine } from "@/lib/cr";
import { departmentLabel, ROLE_LABEL } from "@/lib/portal";
import { useNow } from "@/lib/useNow";
import type { AccountUser } from "@/types/api";
import type { AdminCohort } from "@/types/admin";
import type { CrOverview } from "@/types/cr";
import { ToastProvider, useToast } from "@/components/admin/Toast";
import { NotificationBell } from "@/components/NotificationBell";
import { Logo } from "@/components/site/Logo";
import { PORTAL_CARD, PORTAL_INPUT, PORTAL_LABEL } from "@/components/portal/PortalUi";

const NAV_ITEMS = [
 { href: "/cr", label: "Overview" },
 { href: "/cr/routine", label: "Confirm Classes" },
 { href: "/cr/resources", label: "Notes & Questions" },
 { href: "/cr/results", label: "Top Results" },
 { href: "/cr/students", label: "My Batch Students" },
 { href: "/cr/announcements", label: "Batch Notices" },
 { href: "/cr/events", label: "Event Ideas" },
 { href: "/notifications", label: "Notifications" },
] as const;

function DhakaClock() {
 const now = useNow(1000);
 if (now === null) {
  return (
   <span className="font-mono text-[11px] tabular-nums text-ink-muted">
    Asia/Dhaka --:--:--
   </span>
  );
 }
 const formatted = new Intl.DateTimeFormat("en-GB", {
  timeZone: DHAKA_TIME_ZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
 }).format(new Date(now));
 return (
  <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-ink-secondary">
   {formatted} — Asia/Dhaka
  </span>
 );
}

function cohortOptionLabel(cohort: AdminCohort): string {
 return `${departmentLabel(cohort.department)} — ${cohort.batchLabel}${cohort.isActive ? "" : " (inactive)"}`;
}

function CrShellFrame({ user, children }: { user: AccountUser; children: ReactNode }) {
 const { toast } = useToast();
 const pathname = usePathname();
 const [drawerOpen, setDrawerOpen] = useState(false);
 const [signingOut, setSigningOut] = useState(false);
 const [urlReady, setUrlReady] = useState(false);
 const [selectedCohortId, setSelectedCohortId] = useState("");
 const [adminCohorts, setAdminCohorts] = useState<AdminCohort[]>([]);
 const [batchLabel, setBatchLabel] = useState("Loading batch...");
 const [pendingState, setPendingState] = useState<{ key: string; count: number }>({
  key: "",
  count: 0,
 });
 const isAdmin = user.role === "ADMIN";
 const pendingKey = isAdmin ? selectedCohortId : "own";
 const pendingStudents = pendingState.key === pendingKey ? pendingState.count : 0;

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   const cohortId = new URLSearchParams(window.location.search).get("cohortId") ?? "";
   const validCohortId = /^[a-f\d]{24}$/i.test(cohortId) ? cohortId : "";
   setSelectedCohortId(validCohortId);
   setUrlReady(true);

   if (isAdmin) {
    try {
     const response = await api.get<{ items: AdminCohort[] }>("/admin/cohorts");
     if (!active) return;
     setAdminCohorts(response.items);
     const selected = validCohortId
      ? response.items.find((item) => item.id === validCohortId)
      : null;
     setBatchLabel(selected ? cohortOptionLabel(selected) : validCohortId ? "Selected batch" : "No batch selected");
    } catch {
     if (!active) return;
     setBatchLabel(validCohortId ? "Selected batch" : "No batch selected");
    }
    return;
   }

   try {
    const overview = await api.get<CrOverview>("/cr/overview");
    if (!active) return;
    setBatchLabel(crCohortLine(overview.cohort));
   } catch (cause) {
    if (!active) return;
    const message = errorMessage(cause);
    setBatchLabel(message.includes("batch") ? "No batch assigned yet" : "Your batch");
   }
  })();
  return () => {
   active = false;
  };
 }, [isAdmin]);

 useEffect(() => {
  if (!urlReady) return;
  if (isAdmin && !selectedCohortId) return;
  let active = true;
  const path = isAdmin
   ? `/cr/overview?cohortId=${encodeURIComponent(selectedCohortId)}`
   : "/cr/overview";
  const loadPending = async () => {
   try {
    const overview = await api.get<CrOverview>(path);
    if (active) setPendingState({ key: pendingKey, count: overview.counts.pendingStudents });
   } catch {
    // Keep the last known count; the page itself shows any load error.
   }
  };
  void loadPending();
  const refresh = () => void loadPending();
  window.addEventListener("ccs:cr-pending-changed", refresh);
  return () => {
   active = false;
   window.removeEventListener("ccs:cr-pending-changed", refresh);
  };
 }, [isAdmin, pathname, pendingKey, selectedCohortId, urlReady]);

 useEffect(() => {
  if (!drawerOpen) return;
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  const handleKeyDown = (event: KeyboardEvent) => {
   if (event.key === "Escape") setDrawerOpen(false);
  };
  document.addEventListener("keydown", handleKeyDown);
  return () => {
   document.body.style.overflow = previousOverflow;
   document.removeEventListener("keydown", handleKeyDown);
  };
 }, [drawerOpen]);

 async function handleSignOut() {
  if (signingOut) return;
  setSigningOut(true);
  try {
   await authClient.signOut();
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSigningOut(false);
  }
 }

 function chooseCohort(value: string) {
  const params = new URLSearchParams(window.location.search);
  if (value) params.set("cohortId", value);
  else params.delete("cohortId");
  const query = params.toString();
  const nextUrl = `${pathname || "/cr"}${query ? `?${query}` : ""}`;
  window.history.replaceState(null, "", nextUrl);
  setSelectedCohortId(value);
  const selected = adminCohorts.find((item) => item.id === value);
  setBatchLabel(selected ? cohortOptionLabel(selected) : value ? "Selected batch" : "No batch selected");
 }

 const previewSuffix = isAdmin && selectedCohortId ? `?cohortId=${encodeURIComponent(selectedCohortId)}` : "";
 const activeQuerySuffix = isAdmin && selectedCohortId ? previewSuffix : "";
 const isActive = (href: string) =>
  href === "/cr" ? pathname === "/cr" : pathname.startsWith(href);

 const adminNeedsBatch = isAdmin && urlReady && !selectedCohortId;
 const portalHref = isAdmin && activeQuerySuffix ? `/portal${activeQuerySuffix}` : "/portal";

 const batchSwitcher = (
  <label className="flex min-w-0 items-center gap-1.5 text-xs text-ink-secondary sm:gap-2">
   <span className="hidden font-medium sm:inline">Batch</span>
   <select
    aria-label="Choose a batch to manage"
    value={selectedCohortId}
    onChange={(e) => chooseCohort(e.target.value)}
    className={cn(PORTAL_INPUT, "w-[120px] max-w-[140px] appearance-auto py-1.5 text-xs sm:w-auto sm:max-w-[220px]")}
   >
    <option value="">Choose a batch</option>
    {adminCohorts.map((cohort) => (
     <option key={cohort.id} value={cohort.id}>
      {cohortOptionLabel(cohort)}
     </option>
    ))}
   </select>
  </label>
 );

 const sidebarBody = (onNavigate?: () => void) => (
  <>
   <div className="flex h-16 items-center gap-3 border-b border-hairline px-4 pr-12">
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white p-1 ring-1 ring-hairline">
     <Logo size={36} className="h-full w-full object-contain" />
    </span>
    <div className="min-w-0">
     <p className="truncate font-display text-sm font-semibold leading-tight text-ink">
      {APP_NAME}
     </p>
     <p className="text-xs text-ink-muted">CR Panel</p>
    </div>
   </div>
   <div className="border-b border-hairline px-4 py-3">
    <p className="text-[11px] font-medium text-ink-muted">Your Batch</p>
    <p className="mt-0.5 text-[13px] font-medium leading-5 text-ink">{batchLabel}</p>
   </div>

   <nav aria-label="CR panel sections" className="flex flex-1 flex-col gap-0.5 overflow-y-auto py-4">
    {NAV_ITEMS.map((item) => {
     const active = isActive(item.href);
     const showPending = item.href === "/cr/students" && pendingStudents > 0;
     return (
      <Link
       key={item.href}
       href={`${item.href}${activeQuerySuffix}`}
       onClick={onNavigate}
       aria-current={active ? "page" : undefined}
       className={cn(
        "flex items-center border-l-2 px-4 py-2.5 text-[13px] font-medium transition-colors",
        active
         ? "border-navy bg-surface text-ink"
         : "border-transparent text-ink-secondary hover:bg-canvas-alt hover:text-ink",
       )}
      >
       <span>{item.label}</span>
       {showPending ? (
        <span
         aria-label={`${pendingStudents} waiting for approval`}
         className="ml-auto inline-flex min-w-6 items-center justify-center rounded-md border border-hairline bg-canvas px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-ink-secondary"
        >
         {pendingStudents}
        </span>
       ) : null}
      </Link>
     );
    })}
   </nav>

   <div className="space-y-3 border-t border-hairline p-4">
    <div className="min-w-0">
     <p className="truncate text-[13px] font-medium text-ink">
      {user.name || "CR Account"}
     </p>
     <p className="mt-0.5 truncate text-xs text-ink-muted">{user.email}</p>
     <p className="mt-1 text-xs text-ink-muted">
      {ROLE_LABEL[user.role ?? "CR"] ?? "Class Representative"}
     </p>
    </div>

    <div className="flex flex-col gap-2 pt-1">
     <Link
      href={portalHref}
      onClick={onNavigate}
      className="inline-flex items-center justify-center rounded-lg border border-hairline bg-canvas px-3.5 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:border-navy hover:text-navy"
     >
      Student Portal
     </Link>
     {isAdmin ? (
      <Link
       href="/admin"
       onClick={onNavigate}
       className="inline-flex items-center justify-center rounded-lg border border-hairline bg-canvas px-3.5 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:border-navy hover:text-navy"
      >
       Admin Panel
      </Link>
     ) : null}
     <Link
      href="/"
      onClick={onNavigate}
      className="inline-flex items-center justify-center rounded-lg border border-line-strong bg-canvas px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-navy hover:text-navy"
     >
      Back to Main Site
     </Link>
     <button
      type="button"
      onClick={() => void handleSignOut()}
      disabled={signingOut}
      className="inline-flex items-center justify-center rounded-lg border border-hairline bg-canvas px-3.5 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:border-navy hover:text-navy disabled:cursor-not-allowed disabled:opacity-60"
     >
      {signingOut ? "Signing out..." : "Sign Out"}
     </button>
    </div>
   </div>
  </>
 );

 return (
  <div className="min-h-screen bg-canvas-alt">
   <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-hairline bg-canvas lg:flex">
    {sidebarBody()}
   </aside>

   {drawerOpen ? (
    <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
     <button
      type="button"
      aria-label="Close CR panel menu"
      className="ccs-fade-in absolute inset-0 bg-ink/70 backdrop-blur-[14px]"
      onClick={() => setDrawerOpen(false)}
     />
     <div
      className="absolute inset-y-0 left-0 flex w-72 max-w-[86vw] flex-col border-r border-hairline bg-canvas"
      role="dialog"
      aria-modal="true"
      aria-label="CR panel menu"
     >
      <button
       type="button"
       onClick={() => setDrawerOpen(false)}
       className="absolute right-3 top-3.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-canvas text-ink"
       aria-label="Close menu"
      >
       ✕
      </button>
      {sidebarBody(() => setDrawerOpen(false))}
     </div>
    </div>
   ) : null}

   <div className="lg:pl-64">
    <header className="sticky top-0 z-20 border-b border-hairline bg-canvas/95 backdrop-blur-md">
     <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
       <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-canvas text-ink transition-colors hover:border-navy lg:hidden"
        aria-label="Open CR panel menu"
       >
        <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
         <path d="M3 6h14M3 10h14M3 14h14" />
        </svg>
       </button>
       <div className="min-w-0 lg:hidden">
        <p className="truncate font-display text-sm font-semibold text-ink">CR Panel</p>
        <p className="truncate text-xs text-ink-muted">{batchLabel}</p>
       </div>
       <div className="hidden min-w-0 lg:block">
        <p className="truncate font-display text-sm font-semibold text-ink">{batchLabel}</p>
       </div>
      </div>
      <div className="flex items-center shrink-0 gap-2 sm:gap-3">
       {isAdmin ? batchSwitcher : null}
       <span className="hidden lg:inline-flex">
        <DhakaClock />
       </span>
       <NotificationBell />
      </div>
     </div>
    </header>

    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
     {!urlReady ? (
      <div className="space-y-5" aria-busy="true" aria-label="Loading CR panel">
       <div className="h-9 w-56 animate-pulse rounded-lg bg-surface" />
       <div className="h-5 w-full max-w-xl animate-pulse rounded bg-surface" />
       <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-40 animate-pulse rounded-2xl bg-surface lg:col-span-2" />
        <div className="h-40 animate-pulse rounded-2xl bg-surface" />
       </div>
      </div>
     ) : adminNeedsBatch ? (
      <section className={cn(PORTAL_CARD, "p-6 sm:p-8")}>
       <h1 className="font-display text-2xl font-semibold leading-[1.1] tracking-[-0.02em] text-ink">
        Choose a batch to manage
       </h1>
       <p className="mt-2 max-w-[62ch] text-sm leading-6 text-ink-secondary">
        As an admin, pick a batch from the Batch menu to open the CR panel
        tools for that batch. You can switch batches at any time.
       </p>
       <div className="mt-5 max-w-md">
        <span className={PORTAL_LABEL}>Batch</span>
        <select
         aria-label="Choose a batch to manage"
         value={selectedCohortId}
         onChange={(e) => chooseCohort(e.target.value)}
         className={cn(PORTAL_INPUT, "appearance-auto")}
        >
         <option value="">Choose a batch</option>
         {adminCohorts.map((cohort) => (
          <option key={cohort.id} value={cohort.id}>
           {cohortOptionLabel(cohort)}
          </option>
         ))}
        </select>
        {adminCohorts.length === 0 ? (
         <p className="mt-2 text-xs leading-5 text-ink-muted">
          No batches found yet. Add one in the Admin Panel first.
         </p>
        ) : null}
       </div>
      </section>
     ) : (
      <div key={`cr-page-${selectedCohortId || "default"}`}>{children}</div>
     )}
    </main>
   </div>
  </div>
 );
}

export function CrShell({ user, children }: { user: AccountUser; children: ReactNode }) {
 return (
  <ToastProvider>
   <CrShellFrame user={user}>{children}</CrShellFrame>
  </ToastProvider>
 );
}
