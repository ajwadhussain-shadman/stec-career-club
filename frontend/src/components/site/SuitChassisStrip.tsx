"use client";

import type { CSSProperties } from "react";
import { useAssembleReveal } from "@/components/SuitAssemble";
import {
  DepartmentBadge,
  type DepartmentBadgeKey,
} from "@/components/TextileMarks";
import { cn } from "@/lib/cn";

export const SUIT_CHASSIS_DEFAULT_LABELS = [
  "Yarn Engineering",
  "Fabric Engineering",
  "Wet Process Engineering",
  "Apparel Engineering",
] as const;

const MODULES: ReadonlyArray<{
  badge: DepartmentBadgeKey;
  label: (typeof SUIT_CHASSIS_DEFAULT_LABELS)[number];
  sublabel: string;
  direction: "left" | "top" | "bottom" | "right";
}> = [
  {
    badge: "yarn",
    label: SUIT_CHASSIS_DEFAULT_LABELS[0],
    sublabel: "Spinning & Fibres",
    direction: "left",
  },
  {
    badge: "fabric",
    label: SUIT_CHASSIS_DEFAULT_LABELS[1],
    sublabel: "Weaving & Knitting",
    direction: "top",
  },
  {
    badge: "wet-process",
    label: SUIT_CHASSIS_DEFAULT_LABELS[2],
    sublabel: "Dyeing & Finishing",
    direction: "bottom",
  },
  {
    badge: "apparel",
    label: SUIT_CHASSIS_DEFAULT_LABELS[3],
    sublabel: "Garment & Design",
    direction: "right",
  },
] as const;

/**
 * Four-module white editorial chassis rail between the hero banner and the
 * homepage spotlight block. CMS identityStrip labels stay editable while the
 * four bespoke department emblems/geometry remain fixed.
 */
export function SuitChassisStrip({ items }: { items?: string[] }) {
  const { ref, ready, motionOff } = useAssembleReveal<HTMLElement>();

  return (
    <section
      ref={ref}
      aria-label="Engineering departments"
      data-assemble-ready={ready ? "true" : "false"}
      data-assemble-motion={motionOff ? "off" : "on"}
      className="ccs-chassis-strip relative w-full overflow-x-clip border-y border-[#E5E3DC] bg-white"
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 py-3 sm:px-6 sm:py-3.5 lg:px-8">
        <ol className="grid auto-rows-fr grid-cols-2 items-stretch gap-2 sm:gap-3 md:grid-cols-4 md:gap-2.5">
          {MODULES.map((module, index) => {
            const label = items?.[index]?.trim() || module.label;
            return (
              <li
                key={module.badge}
                style={{ "--ccs-delay": `${index * 90}ms` } as CSSProperties}
                className={cn(
                  "ccs-chassis-plate group relative h-full overflow-hidden rounded-md border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-2.5 transition-colors hover:border-[#14294B]/45 hover:bg-white sm:px-3",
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
                <div className="relative z-[1] flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <span
                    aria-hidden
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E5E3DC] bg-white text-[#14294B] transition-colors duration-300 group-hover:border-[#14294B] group-hover:bg-[#14294B] group-hover:text-white sm:h-11 sm:w-11"
                  >
                    <DepartmentBadge
                      badge={module.badge}
                      size={30}
                      className="h-[24px] w-[24px] sm:h-[30px] sm:w-[30px]"
                    />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="break-words text-[12px] font-semibold leading-[1.2] text-[#14294B] sm:text-[12.5px]">
                      {label}
                    </span>
                    <span className="text-[10.5px] font-medium leading-[1.25] text-[#5B6472] sm:text-[11px]">
                      {module.sublabel}
                    </span>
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
