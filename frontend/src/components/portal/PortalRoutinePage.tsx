"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { DrivePreviewModal } from "@/components/admin/DrivePreviewModal";
import { useToast } from "@/components/admin/Toast";
import { Lightbox } from "@/components/site/Lightbox";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaStamp } from "@/lib/dhakaTime";
import {
 DAY_LABEL_FULL,
 copyTextToClipboard,
 formatPortalDate,
 portalApiPath,
 shiftDateString,
 startOfDhakaWeek,
} from "@/lib/portal";
import {
 DEFAULT_GENERIC_ROUTINE_NOTE,
 SCHEDULE_STATUS_COMPACT_LABEL,
 SCHEDULE_STATUS_LABEL,
 SCHEDULE_STATUS_TONE,
 buildDailyDayCopyText,
 formatDayUpdatedStamp,
 formatPortalDayLong,
} from "@/lib/routine";
import type { PortalRoutine } from "@/types/portal";
import type { DailyDay } from "@/types/routine";
import { DailyClassList } from "./DailyClassList";
import { DailyDayCard } from "./DailyDayCard";
import {
 PORTAL_CARD,
 PORTAL_PRIMARY_BUTTON,
 PORTAL_SECONDARY_BUTTON,
 PortalBadge,
 PortalEmpty,
 PortalError,
 PortalLoading,
 PortalPageHeading,
} from "./PortalUi";

type RoutineTab = "daily" | "generic";

function dayById(data: PortalRoutine, date: string | null): DailyDay {
 if (date) {
  const found = data.days.find((item) => item.date === date);
  if (found) return found;
 }
 return data.today;
}

export function PortalRoutinePage() {
 const { toast } = useToast();
 const [urlReady, setUrlReady] = useState(false);
 const [tab, setTab] = useState<RoutineTab>("daily");
 const [requestedWeek, setRequestedWeek] = useState<string | null>(null);
 const [reloadKey, setReloadKey] = useState(0);
 const [selectedDate, setSelectedDate] = useState<string | null>(null);
 const [data, setData] = useState<PortalRoutine | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [lightboxOpen, setLightboxOpen] = useState(false);
 const [drivePreviewOpen, setDrivePreviewOpen] = useState(false);

 const fetchRoutine = useCallback(async (weekStart: string | null) => {
  try {
   const params = new URLSearchParams();
   if (weekStart) params.set("weekStart", weekStart);
   const query = params.toString();
   const response = await api.get<PortalRoutine>(
    portalApiPath(`/portal/routine${query ? `?${query}` : ""}`),
   );
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null as PortalRoutine | null, error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  void (async () => {
   await Promise.resolve();
   const requestedTab = new URLSearchParams(window.location.search).get("tab");
   if (requestedTab === "generic") setTab("generic");
   setUrlReady(true);
  })();
 }, []);

 useEffect(() => {
  if (!urlReady) return;
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   const result = await fetchRoutine(requestedWeek);
   if (!active) return;
   if (result.response) {
    const next = result.response;
    setData(next);
    setError(null);
    setSelectedDate((previous) => {
     if (previous && next.days.some((day) => day.date === previous)) {
      return previous;
     }
     return requestedWeek ? next.weekStart : next.today.date;
    });
   } else {
    setError(result.error);
   }
   setLoading(false);
   })();
  return () => {
   active = false;
  };
 }, [urlReady, requestedWeek, fetchRoutine, reloadKey]);

 function selectTab(nextTab: RoutineTab) {
  setTab(nextTab);
  const params = new URLSearchParams(window.location.search);
  if (nextTab === "generic") params.set("tab", "generic");
  else params.delete("tab");
  const query = params.toString();
  window.history.replaceState(
   null,
   "",
   `${window.location.pathname}${query ? `?${query}` : ""}`,
  );
 }

 function goToWeek(weekStart: string) {
  setRequestedWeek(weekStart);
  setSelectedDate(weekStart);
  if (data && weekStart === startOfDhakaWeek(data.today.date)) {
   setSelectedDate(data.today.date);
  }
 }

 function goToThisWeek() {
  setRequestedWeek(null);
  if (data) setSelectedDate(data.today.date);
 }

 async function copySelectedDay(day: DailyDay) {
  if (!data) return;
  const copied = await copyTextToClipboard(
   buildDailyDayCopyText({
    cohort: data.cohort,
    date: day.date,
    status: day.status,
    classes: day.classes,
    offDayReason: day.offDayReason,
    generalNote: day.generalNote,
    publishedAt: day.publishedAt,
    updatedByName: day.updatedByName,
    updatedByRole: day.updatedByRole,
   }),
  );
  toast(
   copied
    ? "Copied. You can now paste it into WhatsApp or Messenger."
    : "Your browser blocked copying. Please try again.",
   copied ? "success" : "error",
  );
 }

 if (!urlReady || (loading && !data)) {
  return <PortalLoading label="Loading your class routine" />;
 }
 if (error && !data) {
  return (
   <PortalError
    message={error}
    onRetry={() => setReloadKey((key) => key + 1)}
   />
  );
 }
 if (!data) {
  return (
   <PortalError
    message="We couldn't load your class routine."
    onRetry={() => setReloadKey((key) => key + 1)}
   />
  );
 }

 const thisWeekStart = startOfDhakaWeek(data.today.date);
 const isThisWeek = data.weekStart === thisWeekStart;
 const activeDate = selectedDate ?? data.today.date;
 const selectedDay = dayById(data, activeDate);
 const generic = data.genericRoutine;
 const hasGeneric = Boolean(generic.image || generic.driveUrl);

 return (
  <div className="space-y-5">
   <PortalPageHeading
    title="Class Routine"
    description="See today's and tomorrow's confirmed classes, check the week ahead, and open the official routine for reference. All times are in Bangladesh time (Dhaka)."
   />

   {error ? (
    <p
     role="alert"
     className="rounded-lg bg-claret/10 px-3.5 py-2.5 text-[13px] leading-6 text-claret"
    >
     {error}
    </p>
   ) : null}

   <div
    role="tablist"
    aria-label="Routine sections"
    className="flex flex-wrap gap-1 border-b border-hairline"
   >
    {(
     [
      { value: "daily", label: "Daily Confirmed Classes" },
      { value: "generic", label: "Official / Generic Routine" },
     ] as const
    ).map((item) => (
     <button
      key={item.value}
      type="button"
      role="tab"
      aria-selected={tab === item.value}
      onClick={() => selectTab(item.value)}
      className={cn(
       "border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition-colors",
       tab === item.value
        ? "border-navy text-navy"
        : "border-transparent text-ink-muted hover:text-navy",
      )}
     >
      {item.label}
     </button>
    ))}
   </div>

   {tab === "daily" ? (
    <div className="space-y-5">
     <div className="grid gap-5 lg:grid-cols-2">
      <DailyDayCard day={data.today} title="Today's Classes" />
      <DailyDayCard day={data.tomorrow} title="Tomorrow's Classes" />
     </div>

     <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
       <div>
        <p className="text-sm font-medium text-ink-muted">Week View</p>
        <h2 className="mt-1 font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-2xl">
         {formatPortalDate(data.weekStart)} – {formatPortalDate(data.weekEnd)}
        </h2>
       </div>
       <div className="flex flex-wrap items-center gap-2">
        <button
         type="button"
         onClick={() => goToWeek(shiftDateString(data.weekStart, -7))}
         disabled={loading}
         className={PORTAL_SECONDARY_BUTTON}
        >
         ← Previous Week
        </button>
        {!isThisWeek ? (
         <button
          type="button"
          onClick={goToThisWeek}
          disabled={loading}
          className={PORTAL_SECONDARY_BUTTON}
         >
          Back to This Week
         </button>
        ) : null}
        <button
         type="button"
         onClick={() => goToWeek(shiftDateString(data.weekStart, 7))}
         disabled={loading}
         className={PORTAL_SECONDARY_BUTTON}
        >
         Next Week →
        </button>
       </div>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1.5 border-t border-hairline pt-4">
       {data.days.map((day) => {
        const active = day.date === activeDate;
        return (
         <button
          key={day.date}
          type="button"
          onClick={() => setSelectedDate(day.date)}
          className={cn(
           "flex min-w-0 flex-col items-center gap-1 rounded-md border px-1 py-2 text-center transition-colors",
           active
            ? "border-navy bg-accent-soft text-navy"
            : "border-hairline bg-canvas text-ink-secondary hover:border-navy",
          )}
         >
          <span className="text-[11px] font-medium">
           {DAY_LABEL_FULL[day.dayOfWeek].slice(0, 3)}
          </span>
          <span className="text-[11px] tabular-nums">
           {day.date.slice(8, 10)} {day.date.slice(5, 7)}
          </span>
          <span
           className={cn(
            "rounded-md px-1 py-0.5 text-[10px] font-medium leading-tight",
            SCHEDULE_STATUS_TONE[day.status] ?? "bg-surface text-ink-muted",
           )}
          >
           {SCHEDULE_STATUS_COMPACT_LABEL[day.status] ?? "Not Posted"}
          </span>
         </button>
        );
       })}
      </div>

      {loading ? (
       <div className="mt-5 space-y-3" aria-busy="true">
        {[0, 1].map((item) => (
         <div key={item} className="h-24 animate-pulse rounded-lg bg-surface" />
        ))}
       </div>
      ) : (
       <div className="mt-5 border-t border-hairline pt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
         <div>
          <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
           {formatPortalDayLong(selectedDay.date)}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
           <PortalBadge
            label={SCHEDULE_STATUS_LABEL[selectedDay.status]}
            tone={SCHEDULE_STATUS_TONE[selectedDay.status]}
           />
           {selectedDay.date === data.today.date ? (
            <PortalBadge label="Today" tone="bg-accent-soft text-navy" />
           ) : null}
           {selectedDay.date === data.tomorrow.date ? (
            <PortalBadge label="Tomorrow" tone="bg-accent-soft text-navy" />
           ) : null}
          </div>
         </div>
         <button
          type="button"
          onClick={() => void copySelectedDay(selectedDay)}
          className={PORTAL_PRIMARY_BUTTON}
         >
          Copy for WhatsApp
         </button>
        </div>

        {selectedDay.status === "CONFIRMED" ? (
         <div className="mt-4">
          <DailyClassList classes={selectedDay.classes} />
          {selectedDay.generalNote.trim() ? (
           <p className="mt-3 rounded-lg bg-surface px-3.5 py-2.5 text-[13px] leading-6 text-ink-secondary">
            Note from CR: {selectedDay.generalNote.trim()}
           </p>
          ) : null}
          <p className="mt-3 text-xs text-ink-muted">
           {formatDayUpdatedStamp(
            selectedDay.publishedAt,
            selectedDay.updatedByName,
            selectedDay.updatedByRole,
           )}
          </p>
         </div>
        ) : selectedDay.status === "OFF_DAY" ? (
         <div className="mt-4 rounded-lg bg-claret/10 px-4 py-4">
          <p className="font-medium text-claret">No Classes / Off Day</p>
          <p className="mt-1 text-sm leading-6 text-claret/90">
           {selectedDay.offDayReason.trim() ||
            "No classes are scheduled for this day."}
          </p>
          {selectedDay.generalNote.trim() ? (
           <p className="mt-2 text-[13px] leading-6 text-claret/90">
            Note from CR: {selectedDay.generalNote.trim()}
           </p>
          ) : null}
         </div>
        ) : (
         <div className="mt-4 rounded-lg border border-dashed border-line-strong bg-canvas-alt px-4 py-4 text-[13px] leading-6 text-ink-secondary">
          Not confirmed yet — check back tonight once your CR posts the
          schedule.
         </div>
        )}
       </div>
      )}
     </section>
    </div>
   ) : (
    <div className="space-y-5">
     <div className="rounded-lg border border-hairline bg-surface px-4 py-3.5 text-[13px] leading-6 text-ink-secondary">
      Reference only. Most days teachers don&apos;t follow this routine — always
      check Daily Confirmed Classes for tomorrow&apos;s real schedule.
     </div>

     {!hasGeneric ? (
      <PortalEmpty title="No official routine uploaded yet">
       <p>
        Your CR or an Admin will add the official routine photo or PDF link here
        when available. Always check Daily Confirmed Classes for tomorrow&apos;s
        real schedule.
       </p>
      </PortalEmpty>
     ) : (
      <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
       <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
         <h2 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-2xl">
          {generic.label.trim() || "Official Routine"}
         </h2>
         <p className="mt-1.5 max-w-[72ch] text-[13px] leading-6 text-ink-secondary">
          {generic.note.trim() || DEFAULT_GENERIC_ROUTINE_NOTE}
         </p>
         {generic.updatedAt ? (
          <p className="mt-1 text-xs tabular-nums text-ink-muted">
           Updated {formatDhakaStamp(generic.updatedAt)}
          </p>
         ) : null}
        </div>
       </div>

       {generic.image ? (
        <div className="mt-5">
         <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="group block w-full overflow-hidden rounded-lg border border-hairline bg-canvas-alt p-2 text-left transition-colors hover:border-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
          aria-label="Open the official routine photo full screen"
         >
          <div className="relative mx-auto h-[360px] w-full sm:h-[480px]">
           <Image
            src={generic.image.url}
            alt={generic.image.altText || "Official routine photo"}
            fill
            unoptimized
            sizes="(min-width: 1024px) 900px, 100vw"
            className="object-contain"
           />
          </div>
         </button>
         <p className="mt-2 text-xs text-ink-muted">
          Click the photo to zoom in and read the timetable.
         </p>
        </div>
       ) : null}

       {generic.driveLink ? (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
         <button
          type="button"
          onClick={() => setDrivePreviewOpen(true)}
          className={PORTAL_PRIMARY_BUTTON}
         >
          Open PDF / Preview
         </button>
         <a
          href={generic.driveLink.openUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={PORTAL_SECONDARY_BUTTON}
         >
          Open in Google Drive ↗
         </a>
        </div>
       ) : null}
      </section>
     )}
    </div>
   )}

   <DrivePreviewModal
    open={drivePreviewOpen}
    onClose={() => setDrivePreviewOpen(false)}
    resource={
     generic.driveLink
      ? {
         title: generic.label.trim() || "Official Routine (PDF)",
         driveType: generic.driveLink.driveType,
         driveId: generic.driveLink.driveId,
         resourceKey: generic.driveLink.resourceKey,
         embedUrl: generic.driveLink.embedUrl,
         openUrl: generic.driveLink.openUrl,
         downloadUrl: generic.driveLink.downloadUrl,
        }
      : null
    }
   />

   {lightboxOpen && generic.image ? (
    <Lightbox
     items={[
      {
       id: "official-routine",
       src: generic.image.url,
       title: generic.label.trim() || "Official Routine",
       caption: generic.note.trim() || DEFAULT_GENERIC_ROUTINE_NOTE,
       alt: generic.image.altText || "Official routine photo",
      },
     ]}
     index={0}
     onClose={() => setLightboxOpen(false)}
     onIndexChange={() => undefined}
    />
   ) : null}
  </div>
 );
}
