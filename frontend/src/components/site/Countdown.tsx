"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

const UNITS = ["Days", "Hours", "Mins", "Secs"] as const;

/**
 * Live tabular countdown to an ISO instant. Renders neutral placeholders on
 * first paint (avoids hydration mismatch) and ticks every second on the client.
 */
export function Countdown({
 targetIso,
 className,
 tone = "light",
}: {
 targetIso: string;
 className?: string;
 tone?: "light" | "dark";
}) {
 const [now, setNow] = useState<number | null>(null);

 useEffect(() => {
  const tick = () => setNow(Date.now());
  const initial = window.setTimeout(tick, 0);
  const timer = window.setInterval(tick, 1000);
  return () => {
   window.clearTimeout(initial);
   window.clearInterval(timer);
  };
 }, [targetIso]);

 const target = new Date(targetIso).getTime();
 if (Number.isNaN(target)) return null;

 if (now !== null && target - now <= 0) {
  return (
   <p
    className={cn(
     "text-xs font-medium",
     tone === "dark" ? "text-bronze-light" : "text-navy",
     className,
    )}
   >
    Starting now
   </p>
  );
 }

 const remaining = now === null ? null : Math.max(0, target - now);
 const values: string[] = [
  remaining === null ? "--" : String(Math.floor(remaining / 86_400_000)).padStart(2, "0"),
  remaining === null
   ? "--"
   : String(Math.floor((remaining % 86_400_000) / 3_600_000)).padStart(2, "0"),
  remaining === null
   ? "--"
   : String(Math.floor((remaining % 3_600_000) / 60_000)).padStart(2, "0"),
  remaining === null
   ? "--"
   : String(Math.floor((remaining % 60_000) / 1000)).padStart(2, "0"),
 ];

 const dark = tone === "dark";
 const wrap = dark
  ? "gap-px border border-canvas/15 bg-canvas/15"
  : "gap-px border border-hairline bg-hairline";
 const cell = dark ? "bg-navy px-3 py-3 text-center" : "bg-canvas px-3 py-3 text-center";
 const valueClass = dark
  ? "block font-display text-2xl font-semibold tabular-nums tracking-tight text-white"
  : "block font-display text-2xl font-semibold tabular-nums tracking-tight text-ink";
 const unitClass = dark
  ? "mt-1 block text-[11px] font-medium text-canvas/55"
  : "mt-1 block text-[11px] font-medium text-ink-muted";

 return (
  <div className={cn("grid max-w-sm grid-cols-4", wrap, className)}>
   {UNITS.map((unit, index) => (
    <div key={unit} className={cell}>
     <span className={valueClass}>{values[index]}</span>
     <span className={unitClass}>{unit}</span>
    </div>
   ))}
  </div>
 );
}
