"use client";

import Image from "next/image";
import {
 useEffect,
 useRef,
 useState,
 type KeyboardEvent,
 type TouchEvent,
} from "react";
import { CHROME } from "@/config/site";
import { cn } from "@/lib/cn";
import type { MediaItem } from "@/types/cms";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

const AUTOPLAY_MS = 6500;

/**
 * Architectural hero showcase driven by active MediaAsset records
 * (section: "banner"). Crossfade + gentle scale settle, caption + slide count
 * bottom-left, translucent arrow buttons bottom-right, 2px progress edge.
 * Hover/focus pauses autoplay; clicking an arrow or swiping pauses it for the
 * rest of the visit. Honors prefers-reduced-motion.
 */
export function HeroCarousel({ banners }: { banners: MediaItem[] }) {
 const count = banners.length;
 const [index, setIndex] = useState(0);
 const [hovered, setHovered] = useState(false);
 const [focused, setFocused] = useState(false);
 const [userPaused, setUserPaused] = useState(false);
 const touchStartX = useRef<number | null>(null);

 const paused = hovered || focused || userPaused;

 useEffect(() => {
  if (count <= 1 || paused) return;
  const timer = window.setInterval(() => {
   if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
   setIndex((current) => (current + 1) % count);
  }, AUTOPLAY_MS);
  return () => window.clearInterval(timer);
 }, [count, paused, index]);

 if (count === 0) {
  return (
   <div className="relative overflow-hidden rounded-2xl border border-hairline bg-surface">
    <PhotoPlaceholder
     label={CHROME.bannerFrame}
     note="Banner photos will appear here once added in the Admin panel."
     bordered={false}
     className="aspect-[4/3] max-h-[420px] w-full lg:aspect-[16/11] xl:max-h-[460px]"
    />
   </div>
  );
 }

 const activeIndex = index % count;
 const activeBanner = banners[activeIndex];
 const activeTitle = activeBanner?.title.trim() ?? "";
 const activeDescription = activeBanner?.description.trim() ?? "";
 const activeContain = activeBanner?.fitMode === "contain";

 const step = (direction: -1 | 1) => {
  setUserPaused(true);
  setIndex((current) => (current + direction + count) % count);
 };

 const goToSlide = (next: number) => {
  setUserPaused(true);
  setIndex((next + count) % count);
 };

 function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
  if (count <= 1) return;
  if (event.key === "ArrowLeft") {
   event.preventDefault();
   step(-1);
  } else if (event.key === "ArrowRight") {
   event.preventDefault();
   step(1);
  }
 }

 function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
  touchStartX.current = event.touches[0]?.clientX ?? null;
 }

 function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
  const start = touchStartX.current;
  touchStartX.current = null;
  const end = event.changedTouches[0]?.clientX;
  if (start === null || end === undefined || count <= 1) return;
  const delta = end - start;
  if (Math.abs(delta) < 40) return;
  setUserPaused(true);
  setIndex((current) => (current + (delta < 0 ? 1 : -1) + count) % count);
 }

 return (
  <div
   className="relative rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy"
   role="region"
   aria-roledescription="carousel"
   aria-label="CCS banner photos"
   tabIndex={0}
   onKeyDown={handleKeyDown}
   onMouseEnter={() => setHovered(true)}
   onMouseLeave={() => setHovered(false)}
   onFocusCapture={() => setFocused(true)}
   onBlurCapture={() => setFocused(false)}
   onTouchStart={handleTouchStart}
   onTouchEnd={handleTouchEnd}
  >
   <div className="relative aspect-[4/3] max-h-[420px] w-full overflow-hidden rounded-2xl border border-hairline bg-surface lg:aspect-[16/11] xl:max-h-[460px]">
    {banners.map((banner, slideIndex) => {
     const active = slideIndex === activeIndex;
     const contain = banner.fitMode === "contain";
     return (
      <div
       key={banner.id}
       aria-hidden={!active}
       className={cn(
        "absolute inset-0 transition-opacity duration-700 ease-out",
        contain ? "bg-surface" : "bg-canvas",
        active ? "opacity-100" : "pointer-events-none opacity-0",
       )}
      >
       <Image
        src={banner.urls.banner}
        alt={banner.altText || banner.title || "CCS banner photo"}
        fill
        unoptimized
        priority={slideIndex === 0}
        sizes="(min-width: 1024px) 560px, (min-width: 640px) 90vw, 100vw"
        className={cn(
         contain
          ? "object-contain p-4 pb-24 sm:p-6 sm:pb-28"
          : "object-cover contrast-[1.03]",
         !contain && active && "ccs-settle",
        )}
       />
       {!contain ? (
        <div
         aria-hidden
         className="absolute inset-0 bg-gradient-to-t from-ink/65 via-ink/5 to-transparent"
        />
       ) : null}
      </div>
     );
    })}

    <div
     className={cn(
      "pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3",
      activeContain
       ? "border-t border-hairline bg-canvas/95 px-4 py-3 sm:px-5"
       : "p-5 sm:p-6",
     )}
    >
     <div className="min-w-0 max-w-[78%]">
      <div
       className={cn(
        "flex items-center gap-2 text-[11px] font-medium tabular-nums",
        activeContain ? "text-ink-muted" : "text-canvas/80",
       )}
      >
       {String(activeIndex + 1).padStart(2, "0")} /{" "}
       {String(count).padStart(2, "0")}
      </div>
      {activeTitle ? (
       <p
        className={cn(
         "font-display font-semibold tracking-[-0.02em]",
         activeContain
          ? "mt-0.5 line-clamp-1 text-sm leading-snug text-ink sm:text-base"
          : "mt-2 line-clamp-2 text-xl leading-[1.15] text-white sm:text-2xl",
        )}
       >
        {activeTitle}
       </p>
      ) : null}
      {activeDescription ? (
       <p
        className={cn(
         "line-clamp-1 text-xs",
         activeContain
          ? "mt-0.5 hidden leading-5 text-ink-secondary sm:block"
          : "mt-1.5 hidden max-w-[46ch] leading-5 text-white/80 sm:line-clamp-2",
        )}
       >
        {activeDescription}
       </p>
      ) : null}
     </div>

     {count > 1 ? (
      <div className="pointer-events-auto flex shrink-0 items-center gap-2">
       <button
        type="button"
        onClick={() => step(-1)}
        aria-label="Previous slide"
        className={cn(
         "inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
         activeContain
          ? "border-hairline bg-canvas text-ink-secondary hover:border-navy hover:text-navy focus-visible:outline-navy"
          : "border-white/35 bg-ink/25 text-white backdrop-blur-md hover:bg-ink/45 focus-visible:outline-white",
        )}
       >
        <svg
         aria-hidden
         viewBox="0 0 20 20"
         className="h-4 w-4"
         fill="none"
         stroke="currentColor"
         strokeWidth="1.6"
        >
         <path d="M12 4 6 10l6 6" />
        </svg>
       </button>
       <button
        type="button"
        onClick={() => step(1)}
        aria-label="Next slide"
        className={cn(
         "inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
         activeContain
          ? "border-hairline bg-canvas text-ink-secondary hover:border-navy hover:text-navy focus-visible:outline-navy"
          : "border-white/35 bg-ink/25 text-white backdrop-blur-md hover:bg-ink/45 focus-visible:outline-white",
        )}
       >
        <svg
         aria-hidden
         viewBox="0 0 20 20"
         className="h-4 w-4"
         fill="none"
         stroke="currentColor"
         strokeWidth="1.6"
        >
         <path d="m8 4 6 6-6 6" />
        </svg>
       </button>
      </div>
     ) : null}
    </div>

    {count > 1 ? (
     <div
      className="absolute inset-x-0 bottom-0 z-20 flex h-[2px] gap-1"
      aria-hidden
     >
      {banners.map((banner, slideIndex) => (
       <button
        key={banner.id}
        type="button"
        tabIndex={-1}
        onClick={() => goToSlide(slideIndex)}
        aria-label={`Show slide ${slideIndex + 1}`}
        className={cn(
         "relative h-full flex-1 overflow-hidden",
         activeContain ? "bg-line-strong/40" : "bg-white/25",
        )}
       >
        {slideIndex === activeIndex ? (
         <span
          key={`${activeIndex}-${paused ? "paused" : "playing"}`}
          className={cn(
           "block h-full",
           activeContain ? "bg-navy" : "bg-canvas",
           !paused && "ccs-progress",
          )}
          style={
           paused
            ? { width: `${((activeIndex + 1) / count) * 100}%` }
            : undefined
          }
         />
        ) : null}
       </button>
      ))}
     </div>
    ) : (
     <div
      aria-hidden
      className={cn(
       "absolute inset-x-0 bottom-0 z-20 h-[2px]",
       activeContain ? "bg-line-strong/50" : "bg-canvas/70",
      )}
     />
    )}
   </div>
  </div>
 );
}
