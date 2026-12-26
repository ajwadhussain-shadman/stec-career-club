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
const FALLBACK_ALT = "CCS banner photo";

function isVideoBanner(banner: MediaItem): boolean {
 if (banner.mediaType === "video") return true;
 const rawUrl = (banner.url ?? "").trim();
 if (!rawUrl) return false;
 try {
  return /\.(mp4|webm)$/i.test(new URL(rawUrl).pathname);
 } catch {
  return /\.(mp4|webm)(?:[?#]|$)/i.test(rawUrl);
 }
}

/**
 * Never pass a video URL (or malformed/non-https URL) into an image tag.
 * Returns undefined when no safe image poster exists so the caller can fall
 * back to the paused video first frame or the navy backdrop.
 */
function getValidPosterUrl(banner: MediaItem): string | undefined {
 const rawPoster = (banner.posterUrl ?? "").trim();
 const rawVideo = (banner.url ?? "").trim();
 if (!rawPoster) return undefined;
 if (rawVideo && rawPoster.toLowerCase() === rawVideo.toLowerCase()) {
  return undefined;
 }
 try {
  const poster = new URL(rawPoster);
  if (poster.protocol !== "https:") return undefined;
  if (/\.(mp4|webm)$/i.test(poster.pathname)) return undefined;
  if (rawVideo) {
   try {
    const video = new URL(rawVideo);
    if (poster.href === video.href) return undefined;
   } catch {
    // The video URL is handled by the video element itself.
   }
  }
  return rawPoster;
 } catch {
  return undefined;
 }
}

function startVideoPlayback(video: HTMLVideoElement | null) {
 if (!video) return;
 try {
  if (video.ended) video.currentTime = 0;
  const playback = video.play();
  if (playback && typeof playback.catch === "function") {
   playback.catch(() => undefined);
  }
 } catch {
  // Autoplay can be blocked in some environments; the control falls back to
  // whatever frame the browser already painted, with no broken image icon.
 }
}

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

function HeroSlide({
 banner,
 slideIndex,
 active,
 totalSlides,
 reducedMotion,
 shouldPlay,
 onEnded,
 onRegisterVideo,
}: {
 banner: MediaItem;
 slideIndex: number;
 active: boolean;
 totalSlides: number;
 reducedMotion: boolean;
 shouldPlay: boolean;
 onEnded: () => void;
 onRegisterVideo: (slideIndex: number, node: HTMLVideoElement | null) => void;
}) {
 const [failedPosterUrl, setFailedPosterUrl] = useState<string | null>(null);
 const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

 const isVideo = isVideoBanner(banner);
 const contain = banner.fitMode === "contain";
 const posterUrl = isVideo ? getValidPosterUrl(banner) : undefined;
 const usablePoster =
  posterUrl && failedPosterUrl !== posterUrl ? posterUrl : undefined;
 const imageSrc = (banner.urls?.banner || banner.url || "").trim();
 const usableImage =
  !isVideo && imageSrc && failedImageUrl !== imageSrc ? imageSrc : undefined;
 const label =
  (banner.altText || banner.title || FALLBACK_ALT).trim() || FALLBACK_ALT;

 const mediaClass = contain
  ? "relative z-0 h-full w-full object-contain opacity-30 sm:opacity-40 md:opacity-100"
  : "relative z-0 h-full w-full object-cover object-[78%_center] md:object-center";

 const registerVideo = (node: HTMLVideoElement | null) => {
  onRegisterVideo(slideIndex, node);
 };

 const renderVideo = () => {
  if (reducedMotion) {
   // Reduced motion: show a real, verified poster image when available.
   if (usablePoster) {
    return (
     // The poster fallback must be a plain <img> so onError can swap a failed
     // image for the paused video/navy backdrop without leaving a broken icon.
     // eslint-disable-next-line @next/next/no-img-element
     <img
      src={usablePoster}
      alt={label}
      draggable={false}
      onError={() => setFailedPosterUrl(usablePoster)}
      className={mediaClass}
     />
    );
   }
   // No usable poster: stay paused on the video's first frame (or the navy
   // slide backdrop) instead of ever rendering a broken <img>.
   return (
    <video
     ref={registerVideo}
     src={banner.url}
     muted
     playsInline
     preload="metadata"
     aria-label={label}
     className={mediaClass}
    />
   );
  }

  return (
   <video
    ref={registerVideo}
    src={banner.url}
    poster={usablePoster}
    autoPlay
    muted
    loop={totalSlides === 1}
    playsInline
    preload="metadata"
    aria-label={label}
    onEnded={totalSlides > 1 ? onEnded : undefined}
    onCanPlay={(event) => {
     if (shouldPlay) startVideoPlayback(event.currentTarget);
    }}
    className={mediaClass}
   />
  );
 };

 const renderImage = () => {
  if (!usableImage) return null;
  return (
   <Image
    src={usableImage}
    alt={label}
    fill
    unoptimized
    priority={slideIndex === 0}
    sizes={contain ? "(min-width: 768px) 44vw, 48vw" : "100vw"}
    onError={() => setFailedImageUrl(usableImage)}
    className={
     contain
      ? "z-0 object-contain opacity-30 sm:opacity-40 md:opacity-100"
      : "z-0 object-cover object-[78%_center] md:object-center"
    }
   />
  );
 };

 return (
  <div
   aria-hidden={!active}
   className={cn(
    "absolute inset-0 z-0 bg-[#0F213D] transition-opacity duration-[900ms] ease-out",
    active ? "opacity-100" : "pointer-events-none opacity-0",
   )}
  >
   {contain ? (
    <div className="pointer-events-none absolute bottom-4 left-auto right-3 top-4 z-0 w-[48%] md:bottom-6 md:right-8 md:top-6 md:w-[44%] lg:right-10">
     {isVideo ? renderVideo() : renderImage()}
    </div>
   ) : isVideo ? (
    renderVideo()
   ) : (
    renderImage()
   )}
  </div>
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
  const delay =
   current && isVideoBanner(current) ? VIDEO_SAFETY_MS : AUTOPLAY_MS;
  const timer = window.setTimeout(() => {
   setIndex((previous) => (previous + 1) % count);
  }, delay);
  return () => window.clearTimeout(timer);
 }, [banners, count, hovered, focused, reducedMotion, index]);

 // Play only the active video slide; pause inactive or paused slides cleanly.
 // Also runs after hydration, slide changes, and layout changes on desktop.
 useEffect(() => {
  banners.forEach((banner, slideIndex) => {
   if (!isVideoBanner(banner)) return;
   const video = videoRefs.current[slideIndex];
   if (!video) return;
   const shouldPlay =
    slideIndex === activeIndex && !reducedMotion && !hovered && !focused;
   if (shouldPlay) {
    startVideoPlayback(video);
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

 const canPlayActiveSlide = !reducedMotion && !hovered && !focused;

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
     banners.map((banner, slideIndex) => (
      <HeroSlide
       key={banner.id}
       banner={banner}
       slideIndex={slideIndex}
       active={slideIndex === activeIndex}
       totalSlides={count}
       reducedMotion={reducedMotion}
       shouldPlay={slideIndex === activeIndex && canPlayActiveSlide}
       onEnded={() => step(1)}
       onRegisterVideo={(registeredIndex, node) => {
        videoRefs.current[registeredIndex] = node;
       }}
      />
     ))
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
