"use client";

import Link from "next/link";
import {
 useEffect,
 useRef,
 useState,
 type CSSProperties,
 type ReactNode,
} from "react";
import { AutoScrollRow } from "@/components/AutoScrollRow";
import {
 PAGE_CONTAINER,
 SECTION_HEADING,
 SECTION_PADDING,
 SECTION_SUBTITLE,
} from "@/config/site";
import { cn } from "@/lib/cn";

const REVEAL_RATIO = 0.12;

type RevealAttrs = {
 "data-assemble-ready": "true" | "false";
 "data-assemble-motion": "on" | "off";
};

function revealAttrs(ready: boolean, motionOff: boolean): RevealAttrs {
 return {
  "data-assemble-ready": ready ? "true" : "false",
  "data-assemble-motion": motionOff ? "off" : "on",
 };
}

function delayStyle(delay: number, style?: CSSProperties): CSSProperties {
 return { ...style, "--ccs-delay": `${delay}ms` } as CSSProperties;
}

/**
 * Shared viewport trigger for the suit-assemble primitives.
 * - threshold 0.12, rootMargin "0px 0px -24px 0px", fires once.
 * - Reveals immediately for above-the-fold/already-scrolled elements.
 * - Locks final state with zero motion when IntersectionObserver is missing or
 *   prefers-reduced-motion is active.
 */
export function useAssembleReveal<T extends HTMLElement = HTMLDivElement>(
 immediate = false,
) {
 const ref = useRef<T | null>(null);
 const [ready, setReady] = useState(false);
 const [motionOff, setMotionOff] = useState(false);

 useEffect(() => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  const sync = () => {
   const off =
    query.matches || typeof IntersectionObserver === "undefined";
   setMotionOff(off);
   if (off) setReady(true);
  };
  sync();
  query.addEventListener("change", sync);
  return () => query.removeEventListener("change", sync);
 }, []);

 useEffect(() => {
  if (ready || motionOff) return;
  const node = ref.current;

  if (immediate || !node || typeof IntersectionObserver === "undefined") {
   const timer = window.setTimeout(() => setReady(true), 0);
   return () => window.clearTimeout(timer);
  }

  const revealIfInView = () => {
   const rect = node.getBoundingClientRect();
   // Reveal once 12% is visible, or when above/already scrolled past (fast jumps).
   if (rect.bottom <= 0 || rect.top < 0) {
    setReady(true);
    return true;
   }
   const visible = Math.min(rect.bottom, window.innerHeight) - rect.top;
   if (visible >= Math.max(1, rect.height * REVEAL_RATIO)) {
    setReady(true);
    return true;
   }
   return false;
  };

  const observer = new IntersectionObserver(
   (entries) => {
    if (
     entries.some(
      (entry) =>
       entry.isIntersecting ||
       entry.boundingClientRect.top < 0 ||
       entry.boundingClientRect.bottom <= 0,
     )
    ) {
     setReady(true);
     observer.disconnect();
    }
   },
   { threshold: REVEAL_RATIO, rootMargin: "0px 0px -24px 0px" },
  );
  observer.observe(node);

  const initialCheck = window.setTimeout(() => {
   if (revealIfInView()) observer.disconnect();
  }, 0);
  let fallback: number | null = null;
  fallback = window.setInterval(() => {
   if (revealIfInView()) {
    if (fallback !== null) {
     window.clearInterval(fallback);
     fallback = null;
    }
    observer.disconnect();
   }
  }, 650);

  return () => {
   window.clearTimeout(initialCheck);
   if (fallback !== null) window.clearInterval(fallback);
   observer.disconnect();
  };
 }, [immediate, motionOff, ready]);

 return { ref, ready, motionOff };
}

export type AssembleDirection = "left" | "right" | "top" | "bottom" | "center";

export type AssembleBracketTone =
 | "navy"
 | "slate"
 | "amber"
 | "teal"
 | "light";

export type AssembleSeamAccent = "#14294B" | "#EAB354" | "#2DD4BF" | "light";

const SEAM_CLASS: Record<AssembleSeamAccent, string> = {
 "#14294B": "ccs-seam-navy",
 "#EAB354": "ccs-seam-amber",
 "#2DD4BF": "ccs-seam-teal",
 light: "ccs-seam-light",
};

function BracketTicks({ tone }: { tone: AssembleBracketTone }) {
 return (
  <>
   <span
    aria-hidden
    className={cn(
     "ccs-assemble-bracket ccs-bracket-tl",
     `ccs-bracket-${tone}`,
    )}
   />
   <span
    aria-hidden
    className={cn(
     "ccs-assemble-bracket ccs-bracket-tr",
     `ccs-bracket-${tone}`,
    )}
   />
   <span
    aria-hidden
    className={cn(
     "ccs-assemble-bracket ccs-bracket-bl",
     `ccs-bracket-${tone}`,
    )}
   />
   <span
    aria-hidden
    className={cn(
     "ccs-assemble-bracket ccs-bracket-br",
     `ccs-bracket-${tone}`,
    )}
   />
  </>
 );
}

export function AssemblePlate({
 direction = "center",
 delay = 0,
 immediate = false,
 brackets = false,
 bracketTone = "navy",
 clip = false,
 className,
 style,
 children,
}: {
 direction?: AssembleDirection;
 delay?: number;
 immediate?: boolean;
 brackets?: boolean;
 bracketTone?: AssembleBracketTone;
 clip?: boolean;
 className?: string;
 style?: CSSProperties;
 children?: ReactNode;
}) {
 const { ref, ready, motionOff } = useAssembleReveal<HTMLDivElement>(immediate);
 return (
  <div
   ref={ref}
   {...revealAttrs(ready, motionOff)}
   style={delayStyle(delay, style)}
   className={cn(
    "ccs-assemble-plate",
    `ccs-assemble-${direction}`,
    clip && "ccs-assemble-clip-left",
    brackets &&
     !/(^|\s)(absolute|fixed)(\s|$)/.test(className ?? "") &&
     "relative",
    className,
   )}
  >
   {children}
   {brackets ? <BracketTicks tone={bracketTone} /> : null}
  </div>
 );
}

export function AssembleSeam({
 accent = "#14294B",
 delay = 0,
 immediate = false,
 className,
 style,
}: {
 accent?: AssembleSeamAccent;
 delay?: number;
 immediate?: boolean;
 className?: string;
 style?: CSSProperties;
}) {
 const { ref, ready, motionOff } = useAssembleReveal<HTMLDivElement>(immediate);
 return (
  <div
   ref={ref}
   aria-hidden
   {...revealAttrs(ready, motionOff)}
   style={delayStyle(delay, style)}
   className={cn(
    "ccs-assemble-seam",
    SEAM_CLASS[accent] ?? SEAM_CLASS["#14294B"],
    className,
   )}
  />
 );
}

export function AssembleSweep({
 tone = "light",
 delay = 0,
 immediate = false,
 className,
 style,
}: {
 tone?: "light" | "dark";
 delay?: number;
 immediate?: boolean;
 className?: string;
 style?: CSSProperties;
}) {
 const { ref, ready, motionOff } = useAssembleReveal<HTMLSpanElement>(immediate);
 return (
  <span
   ref={ref}
   aria-hidden
   {...revealAttrs(ready, motionOff)}
   style={delayStyle(delay, style)}
   className={cn(
    "ccs-assemble-sweep",
    tone === "dark" ? "ccs-sweep-dark" : "ccs-sweep-light",
    className,
   )}
  />
 );
}

export function AssembleSection({
 id,
 title,
 subtitle,
 seeAllHref,
 filters,
 meta,
 sectionClassName = "bg-canvas",
 itemCount,
 empty,
 ariaLabel,
 children,
 titleDirection = "left",
 titleDelay = 0,
 controlsDirection = "right",
 controlsDelay = 80,
 seamDelay = 140,
 seamAccent = "#14294B",
 trackDirection = "bottom",
 trackDelay = 190,
 trackBrackets = false,
 bracketTone = "navy",
}: {
 id: string;
 title: ReactNode;
 subtitle?: ReactNode;
 seeAllHref?: string;
 filters?: ReactNode;
 meta?: ReactNode;
 sectionClassName?: string;
 itemCount: number;
 empty?: ReactNode;
 ariaLabel?: string;
 children: ReactNode;
 titleDirection?: AssembleDirection;
 titleDelay?: number;
 controlsDirection?: AssembleDirection;
 controlsDelay?: number;
 seamDelay?: number;
 seamAccent?: AssembleSeamAccent;
 trackDirection?: AssembleDirection;
 trackDelay?: number;
 trackBrackets?: boolean;
 bracketTone?: AssembleBracketTone;
}) {
 const hasRightContent = Boolean(filters || meta || seeAllHref);
 const metaDelay = controlsDelay + (filters ? 60 : 0);
 const seeAllDelay = controlsDelay + (filters ? 60 : 0) + (meta ? 60 : 0);

 return (
  <section
   id={id}
   className={cn("scroll-mt-20 border-b border-hairline", sectionClassName)}
  >
   <div className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
     <AssemblePlate
      direction={titleDirection}
      delay={titleDelay}
      className="min-w-0"
     >
      <h2 className={SECTION_HEADING}>{title}</h2>
      {subtitle ? (
       <p className={cn(SECTION_SUBTITLE, "mt-2")}>{subtitle}</p>
      ) : null}
     </AssemblePlate>

     {hasRightContent ? (
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 lg:shrink-0 lg:justify-end">
       {filters ? (
        <AssemblePlate
         direction={controlsDirection}
         delay={controlsDelay}
         className="inline-flex max-w-full"
        >
         {filters}
        </AssemblePlate>
       ) : null}
       {meta ? (
        <AssemblePlate
         direction={controlsDirection}
         delay={metaDelay}
         className="inline-flex items-center"
        >
         {meta}
        </AssemblePlate>
       ) : null}
       {seeAllHref ? (
        <AssemblePlate
         direction={controlsDirection}
         delay={seeAllDelay}
         className="inline-flex shrink-0"
        >
         <Link
          href={seeAllHref}
          className="group inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-[5px] transition-colors hover:text-navy-hover hover:decoration-navy focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy"
         >
          See All
          <span
           aria-hidden
           className="transition-transform duration-200 group-hover:translate-x-0.5"
          >
           →
          </span>
         </Link>
        </AssemblePlate>
       ) : null}
      </div>
     ) : null}
    </div>

    <div className="relative mt-4 h-[2px] overflow-hidden">
     <AssembleSeam
      accent={seamAccent}
      delay={seamDelay}
      className="absolute inset-x-0 top-0"
     />
     <AssembleSweep
      tone="light"
      delay={seamDelay + 160}
      className="absolute inset-x-0 top-0"
     />
    </div>

    {itemCount > 0 ? (
     <AssemblePlate
      direction={trackDirection}
      delay={trackDelay}
      brackets={trackBrackets}
      bracketTone={bracketTone}
      className="mt-5"
     >
      <AutoScrollRow
       ariaLabel={ariaLabel ?? (typeof title === "string" ? title : id)}
      >
       {children}
      </AutoScrollRow>
     </AssemblePlate>
    ) : empty ? (
     <AssemblePlate
      direction={trackDirection}
      delay={trackDelay}
      brackets={trackBrackets}
      bracketTone={bracketTone}
      className="mt-5"
     >
      {empty}
     </AssemblePlate>
    ) : null}
   </div>
  </section>
 );
}
