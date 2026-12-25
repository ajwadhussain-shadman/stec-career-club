"use client";

import { cn } from "@/lib/cn";
import {
 DAILY_CLASS_STATUS_LABEL,
 DAILY_CLASS_STATUS_TONE,
} from "@/lib/routine";
import { formatPortalTimeRange } from "@/lib/portal";
import type { DailyClass } from "@/types/routine";
import { PortalBadge } from "./PortalUi";

export function DailyClassList({ classes }: { classes: DailyClass[] }) {
 const sorted = [...classes].sort(
  (a, b) =>
   a.startTime.localeCompare(b.startTime) ||
   a.courseName.localeCompare(b.courseName),
 );

 if (sorted.length === 0) return null;

 return (
  <ul className="divide-y divide-hairline border-y border-hairline">
   {sorted.map((item) => (
    <li
     key={item.id || `${item.startTime}-${item.courseCode}-${item.courseName}`}
     className="grid gap-2 py-3.5 sm:grid-cols-[150px_1fr] sm:gap-4"
    >
     <p className="text-[13px] font-medium tabular-nums text-ink">
      {formatPortalTimeRange(item.startTime, item.endTime)}
     </p>
     <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
       <p
        className={cn(
         "font-display text-base font-semibold leading-snug tracking-[-0.01em]",
         item.classStatus === "CANCELLED"
          ? "text-ink-muted line-through decoration-claret/40"
          : "text-ink",
        )}
       >
        {item.courseCode.trim() ? `${item.courseCode.trim()} — ` : ""}
        {item.courseName}
       </p>
       {item.classStatus !== "SCHEDULED" ? (
        <PortalBadge
         label={DAILY_CLASS_STATUS_LABEL[item.classStatus] ?? item.classStatus}
         tone={
          DAILY_CLASS_STATUS_TONE[item.classStatus] ?? "bg-surface text-ink-secondary"
         }
        />
       ) : null}
      </div>
      {[item.room.trim(), item.teacherName.trim(), item.note.trim()].filter(Boolean)
       .length > 0 ? (
       <p className="mt-1 text-[13px] leading-6 text-ink-secondary">
        {[
         item.room.trim() ? `Room ${item.room.trim()}` : "",
         item.teacherName.trim(),
         item.note.trim(),
        ]
         .filter(Boolean)
         .join(" — ")}
       </p>
      ) : null}
     </div>
    </li>
   ))}
  </ul>
 );
}
