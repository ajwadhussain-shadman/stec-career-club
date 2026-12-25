"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import {
 CLASS_STATUS_LABEL,
 CLASS_STATUS_TONE,
 classChangeDetail,
 classTypeLabel,
 formatPortalTimeRange,
} from "@/lib/portal";
import type { PortalMergedClass, PortalMergedStatus } from "@/types/portal";

export const PORTAL_CARD = "rounded-2xl border border-hairline bg-canvas";

export const PORTAL_PRIMARY_BUTTON =
 "inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-4 py-2.5 text-[13px] font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60";

export const PORTAL_SECONDARY_BUTTON =
 "inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-canvas px-4 py-2.5 text-[13px] font-semibold text-ink transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60";

export const PORTAL_QUIET_BUTTON =
 "inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:bg-surface hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-55";

export const PORTAL_INPUT =
 "w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 transition-colors focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15 disabled:cursor-not-allowed disabled:opacity-60";

export const PORTAL_LABEL = "mb-1.5 block text-[13px] font-medium text-ink-secondary";

export function PortalPageHeading({
 title,
 description,
 actions,
}: {
 title: string;
 description?: string;
 actions?: ReactNode;
}) {
 return (
  <div className="flex flex-wrap items-start justify-between gap-4">
   <div>
    <h1 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink">
     {title}
    </h1>
    {description ? (
     <p className="mt-1.5 max-w-[72ch] text-[13px] leading-6 text-ink-secondary">
      {description}
     </p>
    ) : null}
   </div>
   {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
  </div>
 );
}

export function PortalBadge({
 label,
 tone = "bg-surface text-ink-secondary",
}: {
 label: string;
 tone?: string;
}) {
 return (
  <span className={cn("inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium", tone)}>
   {label}
  </span>
 );
}

export function PortalClassStatusBadge({ status }: { status: PortalMergedStatus }) {
 if (status === "REGULAR") return null;
 return <PortalBadge label={CLASS_STATUS_LABEL[status]} tone={CLASS_STATUS_TONE[status]} />;
}

export function PortalClassList({ classes }: { classes: PortalMergedClass[] }) {
 return (
  <ul className="divide-y divide-hairline border-y border-hairline">
   {classes.map((item) => {
    const detail = classChangeDetail(item);
    return (
     <li
      key={`${item.status}-${item.id}`}
      className="grid gap-2 py-3.5 sm:grid-cols-[150px_1fr] sm:gap-4"
     >
      <div>
       <p className="text-[13px] font-medium tabular-nums text-ink">
        {formatPortalTimeRange(item.startTime, item.endTime)}
       </p>
       <p className="mt-0.5 text-xs text-ink-muted">{classTypeLabel(item.type)}</p>
      </div>
      <div className="min-w-0">
       <div className="flex flex-wrap items-center gap-2">
        <p
         className={cn(
          "font-display text-base font-semibold leading-snug tracking-[-0.01em]",
          item.status === "CANCELLED"
           ? "text-ink-muted line-through decoration-claret/40"
           : "text-ink",
         )}
        >
         {item.courseCode} — {item.courseTitle}
        </p>
        <PortalClassStatusBadge status={item.status} />
       </div>
       <p className="mt-1 text-[13px] leading-6 text-ink-secondary">
        {[item.room.trim() ? `Room ${item.room.trim()}` : "", item.teacher.trim(), item.note.trim()]
         .filter(Boolean)
         .join(" — ") || "No room or teacher set"}
       </p>
       {detail ? (
        <p className="mt-1 max-w-[64ch] text-xs leading-5 text-ink-muted">{detail}</p>
       ) : null}
      </div>
     </li>
    );
   })}
  </ul>
 );
}

export function PortalLoading({ label = "Loading your student portal" }: { label?: string }) {
 return (
  <div className="space-y-5" aria-busy="true" aria-label={label}>
   <div className="h-9 w-56 animate-pulse rounded-lg bg-surface" />
   <div className="h-5 w-full max-w-xl animate-pulse rounded bg-surface" />
   <div className="grid gap-4 lg:grid-cols-3">
    <div className="h-40 animate-pulse rounded-2xl bg-surface lg:col-span-2" />
    <div className="h-40 animate-pulse rounded-2xl bg-surface" />
   </div>
   <div className="h-48 animate-pulse rounded-2xl bg-surface" />
  </div>
 );
}

export function PortalError({
 message,
 onRetry,
}: {
 message: string;
 onRetry: () => void;
}) {
 return (
  <div className="rounded-2xl border border-hairline bg-canvas p-6 sm:p-8">
   <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
    We couldn&apos;t load this page
   </h2>
   <p role="alert" className="mt-2 max-w-[58ch] text-sm leading-6 text-ink-secondary">
    {message}
   </p>
   <button type="button" onClick={onRetry} className={cn(PORTAL_PRIMARY_BUTTON, "mt-5")}>
    Try Again
   </button>
  </div>
 );
}

export function PortalEmpty({
 title,
 children,
}: {
 title: string;
 children?: ReactNode;
}) {
 return (
  <div className="border border-dashed border-line-strong bg-canvas-alt px-5 py-8 text-center">
   <p className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
    {title}
   </p>
   {children ? (
    <div className="mx-auto mt-1.5 max-w-[56ch] text-[13px] leading-6 text-ink-muted">
     {children}
    </div>
   ) : null}
  </div>
 );
}
