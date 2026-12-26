"use client";

import Image from "next/image";
import {
 useEffect,
 useRef,
 useState,
 type KeyboardEvent,
 type ReactNode,
 type TouchEvent,
} from "react";
import { PAGE_CONTAINER } from "@/config/site";
import { cn } from "@/lib/cn";
import type { MediaItem } from "@/types/cms";

const AUTOPLAY_MS = 5500;
const VIDEO_SAFETY_MS = 15_000;

function BannerChevron({ direction }: { direction: -1 | 1 }) {
 return (
  <svg
   aria-hidden
   viewBox="0 0 20 20"
   className="h-5 w-5"
   fill="none"
   stroke="currentColor"
   strokeWidth="1.5"
   strokeLinecap="round"
   strokeLinejoin="round"
  >
   <path d={direction === -1 ? "M12 4 6 10l6 6" : "m8 4 6 6-6 6"} />
  </svg>
 );
}

export function HeroCarousel({
 banners,
 children,
}: {
 banners: MediaItem[];
 children: ReactNode;
}) {
 const count = banners.length;
 const [index, setIndex] = useState(0);
 const [hovered, setHovered] = useState(false);
 const [focused, setFocused] = useState(false);
 const [reducedMotion, setReducedMotion] = useState(false);
 const touchStartX = useRef<number | null>(null);
 const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);

 useEffect(() => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  const update = () => setReducedMotion(query.matches);
  update();
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
 }, []);

 const activeIndex = count > 0 ? index % count : 0;
 const activeBanner = count > 0 ? banners[activeIndex] : undefined;
 const activeTitle = activeBanner?.title.trim() ?? "";

 // Image slides auto-advance after 5.5s. Video slides advance when they end;
 // this timeout is only a safety ceiling for long or stalled video clips.
 useEffect(() => {
  if (count <= 1 || hovered || focused || reducedMotion) return;
  const current = banners[index % count];
  const delay = current?.mediaType === "video" ? VIDEO_SAFETY_MS : AUTOPLAY_MS;
  const timer = window.setTimeout(() => {
   setIndex((previous) => (previous + 1) % count);
  }, delay);
  return () => window.clearTimeout(timer);
 }, [banners, count, hovered, focused, reducedMotion, index]);

 // Play only the active video slide; pause inactive or paused slides cleanly.
 useEffect(() => {
  banners.forEach((banner, slideIndex) => {
   if (banner.mediaType !== "video") return;
   const video = videoRefs.current[slideIndex];
   if (!video) return;
   const shouldPlay =
    slideIndex === activeIndex && !reducedMotion && !hovered && !focused;
   if (shouldPlay) {
    if (video.ended) video.currentTime = 0;
    const playback = video.play();
    if (playback && typeof playback.catch === "function") {
     playback.catch(() => undefined);
    }
   } else {
    video.pause();
   }
  });
 }, [banners, activeIndex, reducedMotion, hovered, focused]);

 const goToSlide = (next: number) => {
  if (count <= 1) return;
  setIndex(((next % count) + count) % count);
 };

 const step = (direction: -1 | 1) => {
  goToSlide(activeIndex + direction);
 };

 function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
  if (count <= 1) return;
  if (event.key === "ArrowLeft") {
   event.preventDefault();
   step(-1);
  } else if (event.key === "ArrowRight") {
   event.preventDefault();
   step(1);
  }
 }

 function handleTouchStart(event: TouchEvent<HTMLElement>) {
  touchStartX.current = event.touches[0]?.clientX ?? null;
 }

 function handleTouchEnd(event: TouchEvent<HTMLElement>) {
  const start = touchStartX.current;
  touchStartX.current = null;
  const end = event.changedTouches[0]?.clientX;
  if (start === null || end === undefined || count <= 1) return;
  const delta = end - start;
  if (Math.abs(delta) < 40) return;
  step(delta < 0 ? 1 : -1);
 }

 const renderBars = () => (
  <div className="pointer-events-auto flex shrink-0 items-center gap-2">
   {banners.map((banner, slideIndex) => {
    const active = slideIndex === activeIndex;
    return (
     <button
      key={banner.id}
      type="button"
      onClick={() => goToSlide(slideIndex)}
      aria-label={`Show slide ${slideIndex + 1}${banner.title.trim() ? `: ${banner.title.trim()}` : ""}`}
      aria-current={active ? "true" : undefined}
      className="group/bar inline-flex h-6 items-center rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
     >
      <span
       aria-hidden
       className={cn(
        "block h-[2px] transition-all duration-300",
        active
         ? "w-7 bg-white"
         : "w-4 bg-white/60 group-hover/bar:bg-white/80",
       )}
      />
     </button>
    );
   })}
  </div>
 );

 return (
  <section
   id="home"
   role="region"
   aria-roledescription={count > 1 ? "carousel" : undefined}
   aria-label="Career Club STEC hero"
   tabIndex={count > 1 ? 0 : undefined}
   onKeyDown={handleKeyDown}
   onMouseEnter={() => setHovered(true)}
   onMouseLeave={() => setHovered(false)}
   onFocusCapture={() => setFocused(true)}
   onBlurCapture={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
     setFocused(false);
    }
   }}
   onTouchStart={handleTouchStart}
   onTouchEnd={handleTouchEnd}
   className="group/hero relative isolate flex min-h-[300px] w-full scroll-mt-20 items-center overflow-hidden bg-[#0F213D] px-4 py-8 sm:min-h-[340px] sm:px-6 sm:py-10 md:min-h-[440px] md:max-h-[78vh] md:px-0 md:py-0 lg:h-[500px] xl:h-[540px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white/70"
  >
   {/* Single unified background layer for mobile and desktop. */}
   <div className="absolute inset-0 z-0">
    {count === 0 ? (
     <div className="ccs-hero-fallback absolute inset-0">
      <div className="ccs-hero-texture absolute inset-0" />
     </div>
    ) : (
     banners.map((banner, slideIndex) => {
      const active = slideIndex === activeIndex;
      const contain = banner.fitMode === "contain";
      const isVideo = banner.mediaType === "video";
      const showVideo = isVideo && !reducedMotion;
      const posterUrl = banner.posterUrl || undefined;
      const label =
       banner.altText || banner.title || "CCS banner photo";

      return (
       <div
        key={banner.id}
        aria-hidden={!active}
        className={cn(
         "absolute inset-0 bg-[#0F213D] transition-opacity duration-[900ms] ease-out",
         active ? "opacity-100" : "pointer-events-none opacity-0",
        )}
       >
        {contain ? (
         <div className="pointer-events-none absolute bottom-4 left-auto right-3 top-4 w-[48%] md:bottom-6 md:right-8 md:top-6 md:w-[44%] lg:right-10">
          {showVideo ? (
           <video
            ref={(node) => {
             videoRefs.current[slideIndex] = node;
            }}
            src={banner.url}
            poster={posterUrl}
            autoPlay
            muted
            loop={count === 1}
            playsInline
            preload="metadata"
            aria-label={label}
            onEnded={count > 1 ? () => step(1) : undefined}
            className="h-full w-full object-contain opacity-30 sm:opacity-40 md:opacity-100"
           />
          ) : isVideo ? (
           posterUrl ? (
            <Image
             src={posterUrl}
             alt={label}
             fill
             unoptimized
             priority={slideIndex === 0}
             sizes="(min-width: 768px) 44vw, 48vw"
             className="object-contain opacity-30 sm:opacity-40 md:opacity-100"
            />
           ) : null
          ) : (
           <Image
            src={banner.urls.banner}
            alt={label}
            fill
            unoptimized
            priority={slideIndex === 0}
            sizes="(min-width: 768px) 44vw, 48vw"
            className="object-contain opacity-30 sm:opacity-40 md:opacity-100"
           />
          )}
         </div>
        ) : showVideo ? (
         <video
          ref={(node) => {
           videoRefs.current[slideIndex] = node;
          }}
          src={banner.url}
          poster={posterUrl}
          autoPlay
          muted
          loop={count === 1}
          playsInline
          preload="metadata"
          aria-label={label}
          onEnded={count > 1 ? () => step(1) : undefined}
          className="h-full w-full object-cover object-[78%_center] md:object-center"
         />
        ) : isVideo ? (
         posterUrl ? (
          <Image
           src={posterUrl}
           alt={label}
           fill
           unoptimized
           priority={slideIndex === 0}
           sizes="100vw"
           className="h-full w-full object-cover object-[78%_center] md:object-center"
          />
         ) : null
        ) : (
         <Image
          src={banner.urls.banner}
          alt={label}
          fill
          unoptimized
          priority={slideIndex === 0}
          sizes="100vw"
          className="h-full w-full object-cover object-[78%_center] md:object-center"
         />
        )}
       </div>
      );
     })
    )}
   </div>

   {count > 0 ? (
    <>
     <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r from-[#0B172A]/88 via-[#0B172A]/72 to-[#0B172A]/30 md:hidden"
     />
     <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[1] hidden bg-gradient-to-r from-[#0B172A]/82 via-[#0B172A]/45 to-[#0B172A]/10 md:block"
     />
    </>
   ) : null}

   <div className="relative z-10 w-full">{children}</div>

   {count > 1 ? (
    <>
     <button
      type="button"
      onClick={() => step(-1)}
      onMouseDown={(event) => event.preventDefault()}
      aria-label="Previous banner slide"
      className="absolute left-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-white/80 opacity-0 transition-all duration-300 hover:bg-white/10 hover:text-white focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white group-focus-within/hero:opacity-100 group-hover/hero:opacity-100 lg:inline-flex xl:left-5"
     >
      <BannerChevron direction={-1} />
     </button>
     <button
      type="button"
      onClick={() => step(1)}
      onMouseDown={(event) => event.preventDefault()}
      aria-label="Next banner slide"
      className="absolute right-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-white/80 opacity-0 transition-all duration-300 hover:bg-white/10 hover:text-white focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white group-focus-within/hero:opacity-100 group-hover/hero:opacity-100 lg:inline-flex xl:right-5"
     >
      <BannerChevron direction={1} />
     </button>

     <div className="absolute bottom-3 right-4 z-20 md:hidden">
      {renderBars()}
     </div>

     <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 hidden md:block">
      <div
       className={cn(
        PAGE_CONTAINER,
        "flex items-center justify-between gap-4 pb-4 sm:pb-5",
       )}
      >
       <p className="min-w-0 max-w-[55%] truncate text-[12px] leading-5 text-white/70 sm:max-w-[60%]">
        {activeTitle}
       </p>
       {renderBars()}
      </div>
     </div>
    </>
   ) : null}
  </section>
 );
}
