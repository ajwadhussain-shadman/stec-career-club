"use client";

import type { CSSProperties } from "react";
import { useAssembleReveal } from "@/components/SuitAssemble";
import { cn } from "@/lib/cn";

export const SUIT_CHASSIS_DEFAULT_LABELS = [
 "Yarn Engineering",
 "Fabric Engineering",
 "Wet Process Engineering",
 "Apparel Engineering",
 "Affiliated with BUTEX",
 "Founding Cohort",
] as const;

const MODULES = [
 {
  tag: "01",
  label: SUIT_CHASSIS_DEFAULT_LABELS[0],
  direction: "left",
 },
 {
  tag: "02",
  label: SUIT_CHASSIS_DEFAULT_LABELS[1],
  direction: "top",
 },
 {
  tag: "03",
  label: SUIT_CHASSIS_DEFAULT_LABELS[2],
  direction: "bottom",
 },
 {
  tag: "04",
  label: SUIT_CHASSIS_DEFAULT_LABELS[3],
  direction: "top",
 },
 {
  tag: "BT",
  label: SUIT_CHASSIS_DEFAULT_LABELS[4],
  direction: "bottom",
 },
 {
  tag: "FC",
  label: SUIT_CHASSIS_DEFAULT_LABELS[5],
  direction: "right",
 },
] as const;

/**
 * Six-module white editorial chassis rail between the hero banner and the
 * Founding Chapter block. CMS identityStrip labels stay editable while the
 * six tags/geometry remain fixed.
 */
export function SuitChassisStrip({ items }: { items?: string[] }) {
 const { ref, ready, motionOff } = useAssembleReveal<HTMLElement>();

 return (
  <section
   ref={ref}
   aria-label="Departments and affiliation"
   data-assemble-ready={ready ? "true" : "false"}
   data-assemble-motion={motionOff ? "off" : "on"}
   className="ccs-chassis-strip relative w-full overflow-x-clip border-y border-[#E5E3DC] bg-white"
  >
   <div className="mx-auto w-full max-w-[1200px] px-4 py-3 sm:px-6 sm:py-3.5 lg:px-8">
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:grid-cols-6">
     {MODULES.map((module, index) => {
      const label = items?.[index]?.trim() || module.label;
      return (
       <li
        key={module.tag}
        style={{ "--ccs-delay": `${index * 90}ms` } as CSSProperties}
        className={cn(
         "ccs-chassis-plate group relative overflow-hidden rounded-md border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-2.5 transition-colors hover:border-[#14294B]/45 hover:bg-white",
         `ccs-chassis-plate--${module.direction}`,
        )}
       >
        <span
         aria-hidden
         className="ccs-chassis-top-seam bg-[#14294B]"
        />
        <span aria-hidden className="ccs-chassis-sheen" />
        <span
         aria-hidden
         className="ccs-chassis-tick ccs-chassis-tick--tl"
        />
        <span
         aria-hidden
         className="ccs-chassis-tick ccs-chassis-tick--tr"
        />
        <span
         aria-hidden
         className="ccs-chassis-tick ccs-chassis-tick--bl"
        />
        <span
         aria-hidden
         className="ccs-chassis-tick ccs-chassis-tick--br"
        />
        <div className="relative z-[1] flex min-w-0 flex-col gap-1">
         <span className="text-[11px] font-semibold leading-none tabular-nums text-[#14294B]/70">
          {module.tag}
         </span>
         <span className="text-[12px] font-medium leading-tight text-[#14294B] sm:text-[12.5px]">
          {label}
         </span>
        </div>
       </li>
      );
     })}
    </ol>
   </div>
  </section>
 );
}
