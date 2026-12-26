"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export interface FoundingChapterPoint {
 name: string;
 description: string;
}

const ACCENTS = [
 {
  hex: "#EAB354",
  tile: "border-[#EAB354]/35 bg-[#EAB354]/15 text-[#EAB354]",
 },
 {
  hex: "#2DD4BF",
  tile: "border-[#2DD4BF]/35 bg-[#2DD4BF]/15 text-[#2DD4BF]",
 },
 {
  hex: "#60A5FA",
  tile: "border-[#60A5FA]/35 bg-[#60A5FA]/15 text-[#60A5FA]",
 },
 {
  hex: "#FB923C",
  tile: "border-[#FB923C]/35 bg-[#FB923C]/15 text-[#FB923C]",
 },
] as const;

const STAGGER_MS = 1000;
const BASE_DELAY_MS = 100;
const SWEEP_INTERVAL_MS = 3500;

function pad2(value: number): string {
 return String(value).padStart(2, "0");
}

export function FoundingChapterPoints({
 items,
}: {
 items: FoundingChapterPoint[];
}) {
 const rootRef = useRef<HTMLDivElement | null>(null);
 const startedSweepRef = useRef(false);
 const [visible, setVisible] = useState(false);
 const [reducedMotion, setReducedMotion] = useState(false);
 const [activeIndex, setActiveIndex] = useState(-1);
 const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
 const [hovered, setHovered] = useState(false);

 // Respect reduced motion: show every row at once with no slide or sweep.
 useEffect(() => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  const update = () => {
   setReducedMotion(query.matches);
   if (query.matches) {
    setVisible(true);
    setActiveIndex(-1);
   }
  };
  update();
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
 }, []);

 // Reveal once when at least 10% enters the viewport. Fallback checks ensure
 // items never remain hidden on fast scrolls, restored scroll positions, or
 // browsers without IntersectionObserver.
 useEffect(() => {
  if (visible) return;
  const node = rootRef.current;
  if (!node) return;

  if (typeof IntersectionObserver === "undefined") {
   const timer = window.setTimeout(() => setVisible(true), 0);
   return () => window.clearTimeout(timer);
  }

  const revealIfInView = () => {
   const rect = node.getBoundingClientRect();
   if (rect.top < window.innerHeight && rect.bottom > 0) {
    setVisible(true);
    return true;
   }
   return false;
  };

  const observer = new IntersectionObserver(
   (entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
     setVisible(true);
     observer.disconnect();
    }
   },
   { threshold: 0.1 },
  );
  observer.observe(node);

  const initialCheck = window.setTimeout(() => {
   if (revealIfInView()) {
    observer.disconnect();
   }
  }, 0);
  const fallback = window.setInterval(() => {
   if (revealIfInView()) {
    window.clearInterval(fallback);
    observer.disconnect();
   }
  }, 700);

  return () => {
   window.clearTimeout(initialCheck);
   window.clearInterval(fallback);
   observer.disconnect();
  };
 }, [visible]);

 // Start the calm 3.5s accent sweep only after all points have arrived.
 useEffect(() => {
  if (!visible || reducedMotion || hovered || items.length === 0) return;

  const arrivalMs =
   BASE_DELAY_MS + Math.max(0, items.length - 1) * STAGGER_MS + 500;
  const delay = startedSweepRef.current ? 500 : arrivalMs;
  let interval: number | null = null;

  const start = window.setTimeout(() => {
   const wasStarted = startedSweepRef.current;
   startedSweepRef.current = true;
   if (!wasStarted) setActiveIndex(0);
   interval = window.setInterval(() => {
    setActiveIndex((current) => (current + 1) % items.length);
   }, SWEEP_INTERVAL_MS);
  }, delay);

  return () => {
   window.clearTimeout(start);
   if (interval !== null) window.clearInterval(interval);
  };
 }, [visible, reducedMotion, hovered, items.length]);

 if (items.length === 0) return null;

 return (
  <div
   ref={rootRef}
   onMouseEnter={() => setHovered(true)}
   onMouseLeave={() => {
    setHovered(false);
    setHoveredIndex(null);
   }}
  >
   <ul className="space-y-2.5">
    {items.map((item, index) => {
     const accent = ACCENTS[index % ACCENTS.length]!;
     const arrived = visible || reducedMotion;
     const highlighted =
      hoveredIndex === index ||
      (hoveredIndex === null && activeIndex === index);
     const delay = `${(BASE_DELAY_MS + index * STAGGER_MS) / 1000}s`;

     return (
      <li
       key={`${item.name}-${index}`}
       onMouseEnter={() => setHoveredIndex(index)}
       onMouseLeave={() =>
        setHoveredIndex((current) => (current === index ? null : current))
       }
       style={{
        borderLeftColor: accent.hex,
        ...(arrived && !reducedMotion ? { animationDelay: delay } : {}),
       }}
       className={cn(
        "relative flex items-start gap-3 overflow-hidden rounded-md border border-white/10 border-l-[3px] px-4 py-3.5 transition-[background-color,border-color] duration-500 ease-out sm:px-5",
        arrived
         ? reducedMotion
          ? "translate-x-0 opacity-100"
          : "ccs-point-enter"
         : "translate-x-5 opacity-0",
        highlighted ? "bg-[#1A355C] border-white/20" : "bg-[#142A4A]/90",
       )}
      >
       <span
        aria-hidden
        style={{
         backgroundColor: accent.hex,
         ...(arrived && !reducedMotion ? { animationDelay: delay } : {}),
        }}
        className={cn(
         "absolute inset-y-0 left-0 w-[3px] origin-top",
         arrived
          ? reducedMotion
           ? "scale-y-100"
           : "ccs-point-bar"
          : "scale-y-0",
        )}
       />
       <span
        className={cn(
         "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-[12px] font-semibold tabular-nums",
         accent.tile,
        )}
       >
        {pad2(index + 1)}
       </span>
       <div className="min-w-0">
        <p
         className={cn(
          "text-[14px] font-semibold leading-snug",
          highlighted ? "text-white" : "text-[#F8FAFC]",
         )}
        >
         {item.name.trim()}
        </p>
        {item.description.trim() ? (
         <p
          className={cn(
           "mt-0.5 line-clamp-1 text-[12.5px] leading-[1.45]",
           highlighted ? "text-[#E2E8F0]" : "text-[#CBD5E1]",
          )}
         >
          {item.description.trim()}
         </p>
        ) : null}
       </div>
      </li>
     );
    })}
   </ul>

   <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/10 pt-3 text-[12.5px] text-slate-300">
    <span>4 departments · Open to all batches</span>
    <Link
     href="/#focus"
     className="group inline-flex items-center gap-1 font-medium text-[#EAB354] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
    >
     Explore Focus
     <span
      aria-hidden
      className="transition-transform duration-200 group-hover:translate-x-0.5"
     >
      →
     </span>
    </Link>
   </div>
  </div>
 );
}
