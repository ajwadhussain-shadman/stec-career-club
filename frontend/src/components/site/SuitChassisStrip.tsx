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
  accent: "#EAB354",
  direction: "left",
 },
 {
  tag: "02",
  label: SUIT_CHASSIS_DEFAULT_LABELS[1],
  accent: "#2DD4BF",
  direction: "top",
 },
 {
  tag: "03",
  label: SUIT_CHASSIS_DEFAULT_LABELS[2],
  accent: "#60A5FA",
  direction: "bottom",
 },
 {
  tag: "04",
  label: SUIT_CHASSIS_DEFAULT_LABELS[3],
  accent: "#FB923C",
  direction: "top",
 },
 {
  tag: "BT",
  label: SUIT_CHASSIS_DEFAULT_LABELS[4],
  accent: "#94A3B8",
  direction: "bottom",
 },
 {
  tag: "FC",
  label: SUIT_CHASSIS_DEFAULT_LABELS[5],
  accent: "#EAB354",
  direction: "right",
 },
] as const;

/**
 * Six-module dark-steel chassis rail between the hero banner and the
 * Founding Chapter block. CMS identityStrip labels stay editable while the
 * six tags/accents/geometry remain fixed.
 */
export function SuitChassisStrip({ items }: { items?: string[] }) {
 const { ref, ready, motionOff } = useAssembleReveal<HTMLElement>();

 return (
  <section
   ref={ref}
   aria-label="Departments and affiliation"
   data-assemble-ready={ready ? "true" : "false"}
   data-assemble-motion={motionOff ? "off" : "on"}
   className="ccs-chassis-strip relative w-full overflow-x-clip border-y border-white/10 bg-[#0B172A]"
  >
   <div className="mx-auto w-full max-w-[1200px] px-4 py-3.5 sm:px-6 sm:py-4 lg:px-8">
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:grid-cols-6">
     {MODULES.map((module, index) => {
      const label = items?.[index]?.trim() || module.label;
      return (
       <li
        key={module.tag}
        style={
         {
          "--ccs-delay": `${index * 70}ms`,
          "--ccs-accent": module.accent,
         } as CSSProperties
        }
        className={cn(
         "ccs-chassis-plate group relative overflow-hidden rounded-md border border-white/12 bg-[#112440]/95 px-3 py-2.5 transition-colors duration-300 hover:border-white/25 hover:bg-[#142B4C]",
         `ccs-chassis-plate--${module.direction}`,
        )}
       >
        <span
         aria-hidden
         className="ccs-chassis-top-seam"
         style={{ backgroundColor: module.accent }}
        />
        <span aria-hidden className="ccs-chassis-sheen" />
        <span
         aria-hidden
         className="ccs-chassis-tick ccs-chassis-tick--tl"
         style={{ borderColor: module.accent }}
        />
        <span
         aria-hidden
         className="ccs-chassis-tick ccs-chassis-tick--tr"
         style={{ borderColor: module.accent }}
        />
        <span
         aria-hidden
         className="ccs-chassis-tick ccs-chassis-tick--bl"
         style={{ borderColor: module.accent }}
        />
        <span
         aria-hidden
         className="ccs-chassis-tick ccs-chassis-tick--br"
         style={{ borderColor: module.accent }}
        />
        <div className="relative z-[1] flex min-w-0 flex-col gap-1">
         <span
          className="text-[10px] font-semibold leading-none tabular-nums tracking-[0.04em]"
          style={{ color: module.accent }}
         >
          {module.tag}
         </span>
         <span className="text-[12px] font-medium leading-tight text-slate-100 sm:text-[12.5px] lg:tracking-[-0.02em]">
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
