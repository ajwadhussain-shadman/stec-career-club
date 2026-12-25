"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { DrivePreviewModal } from "@/components/admin/DrivePreviewModal";
import { ToastProvider } from "@/components/admin/Toast";
import { PortalShell } from "@/components/portal/PortalShell";
import { AccountStatusCard, resolveUnauthorizedKind } from "@/components/portal/AccountStatusCard";
import {
 PORTAL_CARD,
 PORTAL_PRIMARY_BUTTON,
 PORTAL_SECONDARY_BUTTON,
 PortalBadge,
 PortalEmpty,
 PortalError,
 PortalLoading,
} from "@/components/portal/PortalUi";
import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { subscribeAccountChanged } from "@/lib/accountEvents";
import { api, errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { cohortOptionLabel } from "@/lib/cohorts";
import { cn } from "@/lib/cn";
import { formatDhakaDateShort } from "@/lib/dhakaTime";
import {
 ANNOUNCEMENT_SCOPE_LABEL,
 departmentLabel,
 formatPortalDateWithDay,
} from "@/lib/portal";
import { resultDepartmentLabel } from "@/lib/results";
import type { AccountUser, MeResponse } from "@/types/api";
import type { AdminCohort } from "@/types/admin";
import type { SiteContent } from "@/types/cms";
import type {
 PortalOverview,
 PortalResource,
 PortalResourcesResponse,
} from "@/types/portal";
import type { TopResult, TopResultsResponse } from "@/types/results";
import { DailyDayCard } from "@/components/portal/DailyDayCard";

const QUIET_LINK =
 "text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy";

function withCohortQuery(path: string, cohortId: string): string {
 if (!cohortId) return path;
 return `${path}${path.includes("?") ? "&" : "?"}cohortId=${encodeURIComponent(cohortId)}`;
}

function AcademicsHub({
 user,
 adminCohorts,
 selectedCohortId,
 onSelectCohort,
 adminCohortError,
}: {
 user: AccountUser;
 adminCohorts: AdminCohort[];
 selectedCohortId: string;
 onSelectCohort: (value: string) => void;
 adminCohortError: string | null;
}) {
 const isAdmin = user.role === "ADMIN";
 const isCR = user.role === "CR";
 const isStudent = (user.role ?? "STUDENT") === "STUDENT";
 const cohortIdForQuery = isAdmin ? selectedCohortId : "";
 const [data, setData] = useState<{
  overview: PortalOverview;
  resources: PortalResource[];
  topResults: TopResult[];
 } | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [preview, setPreview] = useState<PortalResource | null>(null);

 const fetchHub = useCallback(async () => {
  try {
   const query = cohortIdForQuery ? `?cohortId=${encodeURIComponent(cohortIdForQuery)}` : "";
   const [overview, resources, topResults] = await Promise.all([
    api.get<PortalOverview>(`/portal/overview${query}`),
    api.get<PortalResourcesResponse>(`/portal/resources${query}`),
    api.get<TopResultsResponse>("/portal/top-results"),
   ]);
   return {
    data: { overview, resources: resources.items ?? [], topResults: topResults.items ?? [] },
    error: null as string | null,
   };
  } catch (cause) {
   return { data: null, error: errorMessage(cause) };
  }
 }, [cohortIdForQuery]);

 const load = useCallback(async () => {
  setLoading(true);
  const result = await fetchHub();
  if (result.data) {
   setData(result.data);
   setError(null);
  } else {
   setError(result.error ?? "We couldn't load Academics.");
  }
  setLoading(false);
 }, [fetchHub]);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   const result = await fetchHub();
   if (!active) return;
   if (result.data) {
    setData(result.data);
    setError(null);
   } else {
    setError(result.error ?? "We couldn't load Academics.");
   }
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [fetchHub]);

 const pageHref = (path: string) => withCohortQuery(path, cohortIdForQuery);

 if (loading && !data) return <PortalLoading label="Loading Academics" />;
 if (error || !data) {
  return (
   <PortalError
    message={error ?? "We couldn't load Academics."}
    onRetry={() => void load()}
   />
  );
 }

 const { overview, resources, topResults } = data;
 const cohort = overview.cohort;
 const department = departmentLabel(cohort?.department ?? overview.profile.department) || "Not set yet";
 const batch = cohort?.batchLabel || overview.profile.batchLabel || "Not set yet";
 const levelTerm = cohort?.activeLevelTerm?.trim() || "Not set yet";
 const todayLabel = formatPortalDateWithDay(overview.today.date);
 const today = overview.today;
 const tomorrow = overview.tomorrow;

 return (
  <div className="space-y-5">
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div>
     <h1 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink">
      Academics
     </h1>
     <p className="mt-1.5 max-w-[70ch] text-[13px] leading-6 text-ink-secondary">
      Your live classes, notes, and notices for your current batch.
     </p>
    </div>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
     {isStudent ? (
      <Link href="/portal/profile" className={QUIET_LINK}>
       Change Department or Batch
      </Link>
     ) : null}
     {isAdmin ? (
      <label className="flex items-center gap-2 text-xs text-ink-secondary">
       <span className="font-medium">View batch</span>
       <select
        value={selectedCohortId}
        onChange={(event) => onSelectCohort(event.target.value)}
        aria-label="Choose a batch to view"
        className="max-w-[240px] appearance-auto rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-ink"
       >
        <option value="">No batch selected</option>
        {adminCohorts.map((cohortItem) => (
         <option key={cohortItem.id} value={cohortItem.id}>
          {cohortOptionLabel(cohortItem)}
         </option>
        ))}
       </select>
      </label>
     ) : null}
     {isCR ? (
      <Link href="/cr/routine" className={QUIET_LINK}>
       Manage Batch Routine &amp; Links
      </Link>
     ) : null}
     {isAdmin ? (
      <Link href="/admin/routines" className={QUIET_LINK}>
       Manage Batch Routine &amp; Links
      </Link>
     ) : null}
    </div>
   </div>

   {adminCohortError ? (
    <p role="alert" className="rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm leading-6 text-ink-secondary">
     Batches could not load right now. You can still open Class Routines from the
     Admin Panel.
    </p>
   ) : null}

   <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
    <dl className="grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
     <div>
      <dt className="text-ink-muted">Department</dt>
      <dd className="mt-1 font-medium text-ink">{department}</dd>
     </div>
     <div>
      <dt className="text-ink-muted">Batch</dt>
      <dd className="mt-1 font-medium text-ink">{batch}</dd>
     </div>
     <div>
      <dt className="text-ink-muted">Level &amp; Term</dt>
      <dd className="mt-1 font-medium text-ink">{levelTerm}</dd>
     </div>
     <div>
      <dt className="text-ink-muted">Today (Asia/Dhaka)</dt>
      <dd className="mt-1 font-medium tabular-nums text-ink">{todayLabel}</dd>
     </div>
    </dl>
   </section>

   {isAdmin && !cohort ? (
    <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
     <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
      No batch selected yet
     </h2>
     <p className="mt-1.5 max-w-[64ch] text-[13px] leading-6 text-ink-secondary">
      Choose a batch in the View batch menu to preview its classes, notes, and
      notices, or assign your admin batch in Batches &amp; Departments.
     </p>
     <div className="mt-4">
      <Link href="/admin/routines" className={PORTAL_PRIMARY_BUTTON}>
       Open Class Routines →
      </Link>
     </div>
    </section>
   ) : null}

   <div className="grid gap-5 lg:grid-cols-2">
    <DailyDayCard day={today} title="Today's Classes" events={today.events} />
    <DailyDayCard day={tomorrow} title="Tomorrow's Classes" />
   </div>

   <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
    <Link href={pageHref("/portal/routine")} className={PORTAL_PRIMARY_BUTTON}>
     View Full 7-Day Routine →
    </Link>
    <Link
     href={pageHref("/portal/routine?tab=generic")}
     className={QUIET_LINK}
    >
     View Official / Generic Routine (Reference Only)
    </Link>
   </div>

   <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div>
      <h2 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-2xl">
       Notes &amp; Past Questions
      </h2>
      <p className="mt-1 text-[13px] leading-6 text-ink-secondary">
       {overview.counts.resources === 0
        ? "No study resources have been shared for your batch or department yet."
        : `${overview.counts.resources} study resource${overview.counts.resources === 1 ? "" : "s"} available for your batch and department.`}
      </p>
     </div>
     <Link href={pageHref("/portal/resources")} className={PORTAL_SECONDARY_BUTTON}>
      Open Notes &amp; Past Questions →
     </Link>
    </div>

    {resources.length === 0 ? (
     <div className="mt-5">
      <PortalEmpty title="No study links yet">
       <p>Lecture notes and past exam questions will appear here when your CR or an Admin adds them.</p>
      </PortalEmpty>
     </div>
    ) : (
     <ul className="mt-5 divide-y divide-hairline border-y border-hairline">
      {resources.slice(0, 4).map((resource) => (
       <li key={resource.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
        <div className="min-w-0">
         <p className="font-medium leading-snug text-ink">{resource.title}</p>
         <p className="mt-0.5 text-xs text-ink-muted">
          {resource.kind === "NOTE" ? "Lecture Note" : "Past Exam Question"}
          {resource.courseCode.trim() ? ` — ${resource.courseCode.trim()}` : ""}
          {resource.courseTitle.trim() ? ` — ${resource.courseTitle.trim()}` : ""}
         </p>
        </div>
        <button
         type="button"
         onClick={() => setPreview(resource)}
         className={PORTAL_SECONDARY_BUTTON}
        >
         Preview
        </button>
       </li>
      ))}
     </ul>
    )}
   </section>

   <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
    <h2 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-2xl">
     Top Results
    </h2>
    <p className="mt-1 max-w-[64ch] text-[13px] leading-6 text-ink-secondary">
     Standout semester performances shared for Career Club STEC departments.
    </p>
    {topResults.length === 0 ? (
     <p className="mt-4 text-sm text-ink-muted">
      Department top results will appear here once posted by CRs or Admins.
     </p>
    ) : (
     <>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
       {topResults.slice(0, 4).map((result) => (
        <li
         key={result.id}
         className="rounded-xl border border-hairline bg-canvas-alt p-4"
        >
         {result.photo ? (
          <div className="relative mb-3 aspect-[16/10] overflow-hidden rounded-lg border border-hairline bg-surface">
           <Image
            src={result.photo.urls.card}
            alt={result.photo.altText || result.title || result.studentName || "Top result"}
            fill
            unoptimized
            sizes="(min-width: 640px) 300px, 100vw"
            className={result.entryType === "RESULT_CARD" ? "object-contain p-1" : "object-cover"}
           />
          </div>
         ) : null}
         <div className="flex flex-wrap items-center gap-2">
          {[result.rankLabel.trim(), result.levelTerm.trim()].filter(Boolean).length > 0 ? (
           <PortalBadge
            label={[result.rankLabel.trim(), result.levelTerm.trim()].filter(Boolean).join(" — ")}
            tone="bg-accent-soft text-navy"
           />
          ) : null}
          {result.visibility === "STUDENTS_ONLY" ? (
           <PortalBadge label="Students Only" tone="bg-amber-50 text-amber-900" />
          ) : null}
         </div>
         <p className="mt-2 font-display text-base font-semibold leading-snug text-ink">
          {result.entryType === "STUDENT" ? result.studentName : result.title}
         </p>
         <p className="mt-0.5 text-xs text-ink-muted">
          {[resultDepartmentLabel(result.department), result.batchLabel.trim()]
           .filter(Boolean)
           .join(" — ")}
         </p>
         {result.gpa ? (
          <p className="mt-1.5 text-xs text-ink-secondary">
           GPA / CGPA: <span className="font-medium tabular-nums text-ink">{result.gpa}</span>
          </p>
         ) : null}
         {result.note.trim() ? (
          <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-ink-secondary">
           {result.note.trim()}
          </p>
         ) : null}
        </li>
       ))}
      </ul>
      {topResults.length > 4 ? (
       <p className="mt-3 text-xs text-ink-muted">
        Showing 4 of {topResults.length} posted top results.
       </p>
      ) : null}
     </>
    )}
   </section>

   <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <h2 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-2xl">
      Batch &amp; Club Notices
     </h2>
     <Link href={pageHref("/portal/notices")} className={QUIET_LINK}>
      View All Notices
     </Link>
    </div>

    {overview.announcements.length === 0 ? (
     <p className="mt-4 text-sm text-ink-muted">No active notices right now.</p>
    ) : (
     <ul className="mt-4 divide-y divide-hairline">
      {overview.announcements.map((notice) => (
       <li key={notice.id} className="py-3.5 first:pt-0 last:pb-0">
        <div className="flex flex-wrap items-center gap-2">
         {notice.priority === "URGENT" ? (
          <PortalBadge label="Urgent" tone="bg-amber-50 text-amber-900" />
         ) : null}
         <span className="text-xs text-ink-muted">
          {ANNOUNCEMENT_SCOPE_LABEL[notice.scope] ?? "Club notice"}
          {notice.createdAt ? ` — ${formatDhakaDateShort(notice.createdAt)}` : ""}
         </span>
        </div>
        <h3 className="mt-1.5 font-display text-base font-semibold leading-snug tracking-[-0.01em] text-ink">
         {notice.title}
        </h3>
        <p className="mt-1 line-clamp-2 whitespace-pre-line text-[13px] leading-6 text-ink-secondary">
         {notice.body}
        </p>
       </li>
      ))}
     </ul>
    )}
   </section>

   <DrivePreviewModal
    key={preview?.id ?? "no-preview"}
    open={preview !== null}
    resource={preview}
    onClose={() => setPreview(null)}
   />
  </div>
 );
}

function AcademicsAuthorized({ user }: { user: AccountUser }) {
 const isAdmin = user.role === "ADMIN";
 const [adminCohorts, setAdminCohorts] = useState<AdminCohort[]>([]);
 const [selectedCohortId, setSelectedCohortId] = useState("");
 const [adminReady, setAdminReady] = useState(!isAdmin);
 const [adminCohortError, setAdminCohortError] = useState<string | null>(null);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   if (!isAdmin) {
    setAdminReady(true);
    return;
   }
   const query = new URLSearchParams(window.location.search).get("cohortId") ?? "";
   const valid = /^[a-f\d]{24}$/i.test(query) ? query : "";
   setSelectedCohortId(valid);
   try {
    const response = await api.get<{ items: AdminCohort[] }>("/admin/cohorts");
    if (!active) return;
    setAdminCohorts(response.items ?? []);
   } catch (cause) {
    if (!active) return;
    setAdminCohortError(errorMessage(cause));
   } finally {
    if (active) setAdminReady(true);
   }
  })();
  return () => {
   active = false;
  };
 }, [isAdmin]);

 function chooseCohort(value: string) {
  setSelectedCohortId(value);
  const params = new URLSearchParams(window.location.search);
  if (value) params.set("cohortId", value);
  else params.delete("cohortId");
  const query = params.toString();
  window.history.replaceState(null, "", `/academics${query ? `?${query}` : ""}`);
 }

 return (
  <PortalShell key={`academics-${selectedCohortId || "none"}`} user={user}>
   {adminReady ? (
    <AcademicsHub
     user={user}
     adminCohorts={adminCohorts}
     selectedCohortId={selectedCohortId}
     onSelectCohort={chooseCohort}
     adminCohortError={adminCohortError}
    />
   ) : (
    <PortalLoading label="Loading Academics" />
   )}
  </PortalShell>
 );
}

export function AcademicsPage() {
 const { data: session, isPending: authPending } = authClient.useSession();
 const [settings, setSettings] = useState<SiteContent | null>(null);
 const [me, setMe] = useState<AccountUser | null>(null);
 const [loading, setLoading] = useState(false);
 const [error, setError] = useState<string | null>(null);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const content = await api.get<SiteContent>("/public/site-content");
    if (active) setSettings(content);
   } catch {
    // Footer contact details are optional on this page.
   }
  })();
  return () => {
   active = false;
  };
 }, []);

 const loadMe = useCallback(async () => {
  await Promise.resolve();
  setLoading(true);
  setError(null);
  try {
   const response = await api.get<MeResponse>("/me");
   setMe(response.user);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setLoading(false);
  }
 }, []);

 const sessionUserId = session?.user?.id ?? null;
 useEffect(() => {
  if (authPending || !sessionUserId) return;
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   await loadMe();
  })();
  return () => {
   active = false;
  };
 }, [authPending, sessionUserId, loadMe]);

 useEffect(() => {
  return subscribeAccountChanged(() => {
   setMe(null);
   void loadMe();
  });
 }, [loadMe]);

 const approved = me?.status === "APPROVED";
 let content: ReactNode;
 if (approved && me) {
  content = <AcademicsAuthorized user={me} />;
 } else {
  content = (
   <div className="flex min-h-screen flex-col bg-canvas-alt">
    <Navbar />
    <main className="flex-1">
     <section className="mx-auto w-full max-w-4xl px-5 py-12 sm:px-8 lg:py-20">
      {authPending || (session && !me && !error) ? (
       <div
        className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10 lg:p-12"
        aria-busy="true"
        aria-label="Checking your Academics access"
       >
        <div className="h-4 w-40 rounded bg-surface" />
        <div className="mt-4 h-11 w-full max-w-lg rounded-lg bg-surface" />
        <div className="mt-4 h-5 w-full max-w-xl rounded bg-surface" />
        <div className="mt-8 h-11 w-44 rounded-lg bg-surface" />
       </div>
      ) : !session ? (
       <AccountStatusCard kind="signedOut" callbackPath="/academics" />
      ) : !me ? (
       <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10 lg:p-12">
        <p className="text-sm font-medium text-ink-muted">Career Club STEC</p>
        <h1 className="mt-4 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink">
         We couldn&apos;t check your account
        </h1>
        <p className="mt-3 text-sm leading-6 text-ink-muted">
         {error ?? "Please try again in a moment."}
        </p>
        <button
         type="button"
         onClick={() => void loadMe()}
         disabled={loading}
         className={cn(PORTAL_PRIMARY_BUTTON, "mt-6")}
        >
         {loading ? "Checking..." : "Try Again"}
        </button>
       </div>
      ) : (
       <AccountStatusCard
        kind={resolveUnauthorizedKind(me)}
        me={me}
        callbackPath="/academics"
        onSignedOut={() => setMe(null)}
        onCheckStatus={() => void loadMe()}
        checking={loading}
       />
      )}
     </section>
    </main>
    <Footer settings={settings} />
   </div>
  );
 }

 return <ToastProvider>{content}</ToastProvider>;
}
