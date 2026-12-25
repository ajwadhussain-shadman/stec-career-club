"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { CinemaModal } from "@/components/admin/CinemaModal";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { isEmailAddress, isHttpUrl, leaderGroupLabel } from "@/lib/publicContent";
import type { Leader } from "@/types/cms";
import { AdminInlineLink } from "./AdminInlineLink";
import { Reveal } from "./Reveal";

function initialsOf(name: string): string {
 const parts = name.trim().split(/\s+/).filter(Boolean);
 if (parts.length === 0) return "CC";
 return parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function metaLine(leader: Leader): string {
 return [leader.department.trim(), leader.batchLabel.trim()].filter(Boolean).join(" — ");
}

function ExecutiveCard({
 leader,
 onOpen,
 compact = false,
}: {
 leader: Leader;
 onOpen: (leader: Leader) => void;
 compact?: boolean;
}) {
 const cardImage = leader.cardImage;
 const photo = leader.photo;
 const role = leader.roleTitle.trim();
 const meta = metaLine(leader);
 const quote = leader.shortQuote.trim() || leader.bio.trim();

 return (
  <button
   type="button"
   onClick={() => onOpen(leader)}
   className="group block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy"
  >
   <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-hairline bg-surface transition-colors duration-300 group-hover:border-navy/35">
    {cardImage ? (
     <Image
      src={cardImage.urls.card}
      alt={cardImage.altText || `${leader.name} profile card`}
      fill
      unoptimized
      sizes="(min-width: 1280px) 350px, (min-width: 1024px) 320px, 78vw"
      className="object-contain p-2"
     />
    ) : photo ? (
     <Image
      src={photo.urls.portrait}
      alt={photo.altText || leader.name}
      fill
      unoptimized
      sizes="(min-width: 1280px) 350px, (min-width: 1024px) 320px, 78vw"
      className="object-cover"
     />
    ) : (
     <div className="arch-grid absolute inset-0 flex items-center justify-center">
      <span
       aria-hidden
       className="font-display text-4xl font-semibold tracking-[-0.03em] text-ink-muted"
      >
       {initialsOf(leader.name)}
      </span>
     </div>
    )}
   </div>

   <div className={cn("mt-4", compact && "mt-3")}>
    <h3 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
     {leader.name}
    </h3>
    {role ? <p className="mt-1 text-sm font-medium text-navy">{role}</p> : null}
    {!cardImage ? (
     <>
      {meta ? <p className="mt-1.5 text-xs leading-5 text-ink-muted">{meta}</p> : null}
      {quote && !compact ? (
       <p className="mt-2.5 line-clamp-3 text-sm leading-6 text-ink-muted">{quote}</p>
      ) : null}
     </>
    ) : null}
   </div>
  </button>
 );
}

function MemberModal({
 leader,
 onClose,
}: {
 leader: Leader | null;
 onClose: () => void;
}) {
 if (!leader) return null;
 const groupLabel = leaderGroupLabel(leader.group);
 const meta = metaLine(leader);
 const linkedinOk = isHttpUrl(leader.linkedinUrl);
 const emailOk = isEmailAddress(leader.email);
 const image = leader.cardImage ?? leader.photo;
 const isCardImage = Boolean(leader.cardImage);

 return (
  <CinemaModal
   open={leader !== null}
   onClose={onClose}
   title={leader.name}
   description={[leader.roleTitle.trim(), groupLabel].filter(Boolean).join(" — ") || undefined}
   maxWidthClass="max-w-2xl"
  >
   <div className="space-y-5">
    {image ? (
     <div
      className={cn(
       "relative mx-auto w-full overflow-hidden rounded-xl border border-hairline bg-surface",
       isCardImage ? "aspect-[4/5] max-h-[52vh] max-w-[380px]" : "aspect-[4/5] max-h-[50vh] max-w-[340px]",
      )}
     >
      <Image
       src={isCardImage ? leader.cardImage!.urls.card : leader.photo!.urls.portrait}
       alt={image.altText || leader.name}
       fill
       unoptimized
       sizes="380px"
       className={isCardImage ? "object-contain p-2" : "object-cover"}
      />
     </div>
    ) : null}

    {meta || leader.wing.trim() || leader.tenureLabel.trim() ? (
     <dl className="grid gap-3 border-y border-hairline py-4 text-sm sm:grid-cols-2">
      {meta ? (
       <div>
        <dt className="text-ink-muted">Department &amp; Batch</dt>
        <dd className="mt-0.5 font-medium text-ink">{meta}</dd>
       </div>
      ) : null}
      {leader.wing.trim() ? (
       <div>
        <dt className="text-ink-muted">Wing</dt>
        <dd className="mt-0.5 font-medium text-ink">{leader.wing.trim()}</dd>
       </div>
      ) : null}
      {leader.tenureLabel.trim() ? (
       <div>
        <dt className="text-ink-muted">Years in role</dt>
        <dd className="mt-0.5 font-medium text-ink">{leader.tenureLabel.trim()}</dd>
       </div>
      ) : null}
     </dl>
    ) : null}

    {leader.shortQuote.trim() ? (
     <p className="border-l-2 border-navy pl-4 text-[15px] italic leading-7 text-ink-secondary">
      {leader.shortQuote.trim()}
     </p>
    ) : null}

    {leader.bio.trim() ? (
     <p className="whitespace-pre-line text-[15px] leading-8 text-ink-secondary">
      {leader.bio.trim()}
     </p>
    ) : null}

    {linkedinOk || emailOk ? (
     <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-hairline pt-4 text-[13px] font-medium">
      {linkedinOk ? (
       <a
        href={leader.linkedinUrl.trim()}
        target="_blank"
        rel="noopener noreferrer"
        className="text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
       >
        LinkedIn
       </a>
      ) : null}
      {emailOk ? (
       <a
        href={`mailto:${leader.email.trim()}`}
        className="break-all text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
       >
        {leader.email.trim()}
       </a>
      ) : null}
     </div>
    ) : null}
   </div>
  </CinemaModal>
 );
}

export function ExecutiveShowcase() {
 const [members, setMembers] = useState<Leader[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [selected, setSelected] = useState<Leader | null>(null);
 const [reducedMotion, setReducedMotion] = useState(false);
 const [activeIndex, setActiveIndex] = useState(0);
 const wrapperRef = useRef<HTMLDivElement | null>(null);
 const viewportRef = useRef<HTMLDivElement | null>(null);
 const trackRef = useRef<HTMLDivElement | null>(null);

 const loadLeaders = useCallback(async () => {
  try {
   const response = await api.get<{ items: Leader[] }>("/public/leadership");
   return {
    items: [...(response.items ?? [])]
     .filter((leader) => leader.showOnHome !== false)
     .sort((a, b) => a.displayOrder - b.displayOrder),
    error: null as string | null,
   };
  } catch (cause) {
   return { items: [] as Leader[], error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await loadLeaders();
   if (!active) return;
   setMembers(result.items);
   setError(result.error);
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [loadLeaders]);

 useEffect(() => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  const apply = () => setReducedMotion(query.matches);
  apply();
  query.addEventListener("change", apply);
  return () => query.removeEventListener("change", apply);
 }, []);

 const desktopAnimated = !reducedMotion && members.length > 1;

 useEffect(() => {
  if (!desktopAnimated) return;
  const wrapper = wrapperRef.current;
  const viewport = viewportRef.current;
  const track = trackRef.current;
  if (!wrapper || !viewport || !track) return;

  let raf = 0;
  const update = () => {
   raf = 0;
   const rect = wrapper.getBoundingClientRect();
   const scrollable = wrapper.offsetHeight - window.innerHeight;
   const progress = scrollable > 0 ? Math.min(1, Math.max(0, -rect.top / scrollable)) : 0;
   const maxTranslate = Math.max(0, track.scrollWidth - viewport.clientWidth);
   const x = -progress * maxTranslate;
   track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;

   const cardNodes = Array.from(track.children) as HTMLElement[];
   const center = viewport.clientWidth / 2;
   for (const card of cardNodes) {
    const cardCenter = card.offsetLeft + card.offsetWidth / 2 + x;
    const distance = Math.abs(cardCenter - center) / Math.max(1, viewport.clientWidth * 0.6);
    const factor = Math.max(0, 1 - distance);
    card.style.transform = `scale(${(0.96 + 0.04 * factor).toFixed(3)})`;
    card.style.opacity = `${(0.55 + 0.45 * factor).toFixed(3)}`;
   }

   const next = Math.min(members.length - 1, Math.round(progress * (members.length - 1)));
   setActiveIndex((previous) => (previous === next ? previous : next));
  };

  const schedule = () => {
   if (!raf) raf = window.requestAnimationFrame(update);
  };

  update();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  const observer =
   typeof IntersectionObserver !== "undefined"
    ? new IntersectionObserver(
       (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) schedule();
       },
       { threshold: 0.05 },
      )
    : null;
  observer?.observe(wrapper);

  return () => {
   window.removeEventListener("scroll", schedule);
   window.removeEventListener("resize", schedule);
   observer?.disconnect();
   if (raf) window.cancelAnimationFrame(raf);
  };
 }, [desktopAnimated, members.length]);

 function goTo(index: number) {
  const clamped = Math.max(0, Math.min(members.length - 1, index));
  const wrapper = wrapperRef.current;
  if (!wrapper || members.length <= 1) {
   setActiveIndex(clamped);
   return;
  }
  const scrollable = wrapper.offsetHeight - window.innerHeight;
  const top =
   window.scrollY +
   wrapper.getBoundingClientRect().top +
   (clamped / (members.length - 1)) * scrollable;
  window.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
 }

 const title = "People Who Lead the Club";
 const intro = "Meet the students who plan, coordinate, and guide the club's work.";

 if (loading) {
  return (
   <section id="leadership" className="scroll-mt-24 border-b border-hairline bg-canvas-alt">
    <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
     <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
      {title}
     </h2>
     <p className="mt-4 max-w-[52ch] text-[15px] leading-7 text-ink-muted">{intro}</p>
     <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading club leaders">
      {[0, 1, 2].map((index) => (
       <div key={index} className="aspect-[4/5] rounded-2xl bg-surface" />
      ))}
     </div>
    </div>
   </section>
  );
 }

 return (
  <section id="leadership" className="scroll-mt-24 border-b border-hairline bg-canvas-alt">
   {error ? (
    <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
     <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
      {title}
     </h2>
     <p role="alert" className="mt-4 max-w-[52ch] text-sm leading-6 text-ink-muted">
      Could not load club leaders right now. {error}
     </p>
     <button
      type="button"
      onClick={() => {
       setLoading(true);
       setError(null);
       void loadLeaders().then((result) => {
        setMembers(result.items);
        setError(result.error);
        setLoading(false);
       });
      }}
      className="mt-5 inline-flex items-center justify-center rounded-lg border border-line-strong bg-canvas px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy"
     >
      Try Again
     </button>
    </div>
   ) : members.length === 0 ? (
    <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
     <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
      {title}
     </h2>
     <p className="mt-4 max-w-[52ch] text-[15px] leading-7 text-ink-muted">{intro}</p>
     <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-line-strong bg-canvas px-6 py-7">
      <p className="text-sm leading-6 text-ink-muted">
       Executive committee profiles will appear here soon.
      </p>
      <AdminInlineLink label="Add executive profiles" />
     </div>
    </div>
   ) : !desktopAnimated ? (
    <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
     <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
      {title}
     </h2>
     <p className="mt-4 max-w-[52ch] text-[15px] leading-7 text-ink-muted">{intro}</p>
     <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {members.map((leader) => (
       <ExecutiveCard key={leader.id} leader={leader} onOpen={setSelected} />
      ))}
     </div>
    </div>
   ) : (
    <>
     <div className="lg:hidden">
      <div className="px-5 pb-2 pt-16 sm:px-8 sm:pt-20">
       <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
        {title}
       </h2>
       <p className="mt-4 max-w-[52ch] text-[15px] leading-7 text-ink-muted">{intro}</p>
      </div>
      <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-16 pt-6 sm:px-8">
       {members.map((leader) => (
        <Reveal key={leader.id} className="w-[78vw] max-w-[320px] shrink-0 snap-start">
         <ExecutiveCard leader={leader} onOpen={setSelected} />
        </Reveal>
       ))}
      </div>
     </div>

     <div
      ref={wrapperRef}
      className="relative hidden lg:block"
      style={{ height: `${130 + (members.length - 1) * 42}vh` }}
     >
      <div className="sticky top-16 flex h-[calc(100vh-4rem)] items-center overflow-hidden">
       <div className="mx-auto grid h-full w-full max-w-7xl grid-cols-12 items-center gap-8 px-8">
        <div className="col-span-3">
         <h2 className="max-w-[10ch] font-display text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-ink xl:text-5xl">
          {title}
         </h2>
         <p className="mt-5 max-w-[32ch] text-[15px] leading-7 text-ink-muted">
          {intro}
         </p>
         <div className="mt-8 flex items-center gap-4">
          <span className="font-mono text-sm tabular-nums text-ink-secondary">
           {String(activeIndex + 1).padStart(2, "0")} / {String(members.length).padStart(2, "0")}
          </span>
          <div className="flex items-center gap-2">
           <button
            type="button"
            onClick={() => goTo(activeIndex - 1)}
            disabled={activeIndex <= 0}
            aria-label="Previous club leader"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-canvas text-ink-secondary transition-colors hover:border-navy hover:text-navy disabled:cursor-not-allowed disabled:opacity-40"
           >
            ←
           </button>
           <button
            type="button"
            onClick={() => goTo(activeIndex + 1)}
            disabled={activeIndex >= members.length - 1}
            aria-label="Next club leader"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-canvas text-ink-secondary transition-colors hover:border-navy hover:text-navy disabled:cursor-not-allowed disabled:opacity-40"
           >
            →
           </button>
          </div>
         </div>
        </div>

        <div ref={viewportRef} className="col-span-9 overflow-hidden py-8">
         <div ref={trackRef} className="flex w-max gap-6 will-change-transform">
          {members.map((leader) => (
           <div key={leader.id} className="w-[320px] shrink-0 xl:w-[350px]">
            <ExecutiveCard leader={leader} onOpen={setSelected} />
           </div>
          ))}
         </div>
        </div>
       </div>
      </div>
     </div>
    </>
   )}

   <MemberModal leader={selected} onClose={() => setSelected(null)} />
  </section>
 );
}
