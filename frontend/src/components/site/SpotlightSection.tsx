"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { PAGE_CONTAINER } from "@/config/site";
import { cn } from "@/lib/cn";
import {
  CLUB_IDENTITY_LINE,
  COLLEGE_ESTABLISHED_YEAR,
  formatFoundingDate,
} from "@/lib/founding";
import { formatDhakaDate, formatDhakaRange } from "@/lib/dhakaTime";
import {
 AssemblePlate,
 AssembleSeam,
 AssembleSweep,
} from "@/components/SuitAssemble";
import type { EventItem, WingItem } from "@/types/cms";
import { FoundingChapterPoints } from "./FoundingChapterPoints";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

const STANDARD_FOCUS_PILLARS: Array<{ name: string; description: string }> = [
 {
  name: "Career Workshops & CV Clinics",
  description: "Hands-on CV, interview, and career readiness sessions.",
 },
 {
  name: "Factory Visits & Industry Exposure",
  description: "Mill visits, guest talks, and direct links with textile professionals.",
 },
 {
  name: "Mentoring & Alumni Links",
  description: "Guidance from seniors, alumni, and industry mentors.",
 },
 {
  name: "Batch Updates & Study Resources",
  description: "Class routines, notices, notes, and exam resources in one place.",
 },
];

function formatCategory(value: string): string {
 const trimmed = value.trim();
 if (!trimmed) return "";
 return trimmed
  .replace(/_/g, " ")
  .toLowerCase()
  .replace(/^./, (char) => char.toUpperCase());
}

function SpotlightStats({
 foundingDate,
 identityNote,
}: {
 foundingDate?: string;
 identityNote?: string;
}) {
 const stats = [
  { label: "Club Founded", value: formatFoundingDate(foundingDate) },
  { label: "College Established", value: COLLEGE_ESTABLISHED_YEAR },
  { label: "Departments", value: "04" },
  { label: "Affiliation", value: "BUTEX" },
 ];
 const colsClass =
  stats.length >= 4
   ? "sm:grid-cols-2 lg:grid-cols-4"
   : stats.length === 3
    ? "sm:grid-cols-3"
    : stats.length === 2
     ? "sm:grid-cols-2"
     : "sm:grid-cols-1";
 const note =
  (identityNote ?? "").trim() ||
  CLUB_IDENTITY_LINE;

 return (
  <div className="w-full bg-[#FAF9F6]">
   <div className={cn(PAGE_CONTAINER, "py-8 sm:py-10")}>
    <AssemblePlate
     direction="left"
     delay={0}
     className="flex flex-col gap-1 pb-2.5 sm:flex-row sm:items-baseline sm:justify-between"
    >
     <p className="text-[12.5px] font-medium text-[#3F4856]">
      By the numbers
     </p>
     <p className="text-[12px] text-[#3F4856] sm:text-right sm:text-[12.5px]">
      {note}
     </p>
    </AssemblePlate>
    <div className="relative mt-2 h-[2px] overflow-hidden">
     <AssembleSeam accent="#14294B" delay={60} />
     <AssembleSweep
      tone="light"
      delay={220}
      className="absolute inset-x-0 top-0"
     />
    </div>
    <AssemblePlate
     direction="center"
     delay={80}
     brackets
     className="textile-stats-brackets"
    >
     <dl
      className={cn(
       "flex flex-col divide-y divide-[#E5E3DC] sm:grid sm:divide-y-0 sm:divide-x",
       colsClass,
      )}
     >
      {stats.map((stat, index) => (
       <AssemblePlate
        key={stat.label}
        direction="bottom"
        delay={90 * (index + 1)}
        className="flex items-baseline justify-between gap-4 py-2.5 sm:block sm:px-4 sm:py-5 sm:text-center"
       >
        <dt className="text-[12px] text-[#4B5563] sm:text-[12.5px]">
         {stat.label}
        </dt>
        <dd className="whitespace-nowrap text-[1.25rem] font-semibold leading-[1.15] tracking-[-0.02em] text-[#14294B] tabular-nums sm:mt-1 sm:text-[1.45rem]">
         {stat.value}
        </dd>
       </AssemblePlate>
      ))}
     </dl>
    </AssemblePlate>
    <div className="relative mt-0 h-[2px] overflow-hidden">
     <AssembleSeam accent="#14294B" delay={180} />
     <AssembleSweep
      tone="light"
      delay={380}
      className="absolute inset-x-0 top-0"
     />
    </div>
   </div>
  </div>
 );
}

/**
 * Crisp white editorial spotlight for the Admin's highlighted event
 * (isFeaturedOnHome) or nearest upcoming event server-side. Falls back to an
 * active club spotlight with the club's focus pillars when no event is picked.
 * "By the numbers" follows on the full-width #FAF9F6 band below.
 */
export function SpotlightSection({
 event,
 foundingDate,
 identityNote,
 pillars = [],
}: {
 event: EventItem | null;
 foundingDate?: string;
 identityNote?: string;
 pillars?: WingItem[];
}) {
 const { data: session } = authClient.useSession();
 const [coverInfo, setCoverInfo] = useState<{
  id: string;
  ratio: number;
 } | null>(null);

 const user = session?.user as
  | (NonNullable<typeof session>["user"] & {
     role?: string;
     status?: string;
    })
  | undefined;
 const isAdmin = user?.role === "ADMIN" && user?.status === "APPROVED";
 const foundingLabel = formatFoundingDate(foundingDate);

 if (!event) {
  const storedPillars = pillars
   .filter((item) => item.name.trim() !== "")
   .sort((a, b) => a.order - b.order);
  const panelItems =
   storedPillars.length > 0 ? storedPillars : STANDARD_FOCUS_PILLARS;

  return (
   <section
    id="spotlight"
    className="scroll-mt-20 border-b border-[#E5E3DC] bg-white"
   >
    <div className="w-full border-b border-[#E5E3DC] bg-white text-[#14294B]">
     <div className="relative h-[2px] overflow-hidden">
      <AssembleSeam accent="#14294B" delay={0} />
      <AssembleSweep
       tone="light"
       delay={180}
       className="absolute inset-x-0 top-0"
      />
     </div>
     <div className={cn(PAGE_CONTAINER, "pt-10 pb-10 sm:pt-12 sm:pb-12 lg:pt-14")}>
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
       <AssemblePlate
        direction="left"
        delay={80}
        brackets
        bracketTone="navy"
        className="min-w-0 lg:col-span-7"
       >
        <p className="text-[13px] text-[#5B6472]">
         Career Club STEC (CCS) · Club Founded {foundingLabel}
        </p>
        <h2 className="mt-3 text-balance font-display text-[clamp(1.65rem,2.8vw,2.35rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#14294B]">
         Connecting Students with Opportunities, Knowledge &amp; Careers.
        </h2>
        <p className="mt-3.5 max-w-[54ch] text-[14.5px] leading-[1.6] text-[#4B5563]">
         Founded on {foundingLabel} at Sylhet Textile Engineering College,
         South Surma, Sylhet, Career Club STEC (CCS) is an active student-led
         club. We have already hosted seminars, workshops, and inter-college
         collaborations, and welcomed the STEC 2nd batch at Orientation &amp;
         Fresher Reception 2026.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
         <Link
          href="/events"
          className="group inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-[#D5D1C8] bg-[#FAF9F6] px-4 text-[13.5px] font-medium text-[#14294B] transition-colors hover:bg-[#F1F0EC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B]"
         >
          Explore Events
          <span
           aria-hidden
           className="transition-transform duration-200 group-hover:translate-x-0.5"
          >
           →
          </span>
         </Link>
         <Link
          href="/join"
          className="group inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-[#14294B] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#0F213D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B]"
         >
          Join the Club
          <span
           aria-hidden
           className="transition-transform duration-200 group-hover:translate-x-0.5"
          >
           →
          </span>
         </Link>
         <a
          href="#contact"
          className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-[#D5D1C8] bg-[#FAF9F6] px-4 text-[13.5px] font-medium text-[#14294B] transition-colors hover:bg-[#F1F0EC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B]"
         >
          Contact the Club
         </a>
        </div>

        {isAdmin ? (
         <Link
          href="/admin/content?section=events"
          className="mt-4 inline-block text-[12px] text-[#5B6472] underline underline-offset-4 transition-colors hover:text-[#14294B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14294B]"
         >
          Pick a featured event →
         </Link>
        ) : null}
       </AssemblePlate>

       <div className="min-w-0 lg:col-span-5">
        <FoundingChapterPoints items={panelItems} />
       </div>
      </div>
     </div>
    </div>

    <SpotlightStats foundingDate={foundingDate} identityNote={identityNote} />
   </section>
  );
 }

 const dateLabel = formatDhakaDate(event.startAt);
 const rangeLabel = formatDhakaRange(event.startAt, event.endAt);
 const categoryLabel =
  formatCategory(event.category) || (event.type === "program" ? "Programme" : "Event");
 const coverContain =
  coverInfo?.id === event.id && coverInfo.ratio <= 1.2;

 return (
  <section
   id="spotlight"
   className="scroll-mt-20 border-b border-[#E5E3DC] bg-white"
  >
   <div className="w-full border-b border-[#E5E3DC] bg-white text-[#14294B]">
    <div className="relative h-[2px] overflow-hidden">
     <AssembleSeam accent="#14294B" delay={0} />
     <AssembleSweep
      tone="light"
      delay={180}
      className="absolute inset-x-0 top-0"
     />
    </div>
    <div className={cn(PAGE_CONTAINER, "pt-10 pb-10 sm:pt-12 sm:pb-12 lg:pt-14")}>
     <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
      <AssemblePlate
       direction="left"
       delay={80}
       brackets
       bracketTone="navy"
       className="min-w-0 lg:col-span-7"
      >
       <p className="text-[13px] text-[#5B6472]">
        {categoryLabel}
        {dateLabel ? ` · ${dateLabel}` : ""}
       </p>

       <h2 className="mt-3 text-balance font-display text-[clamp(1.65rem,2.8vw,2.35rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#14294B]">
        <Link
         href={`/events/${event.slug}`}
         className="transition-colors hover:text-[#0F213D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14294B]"
        >
         {event.title}
        </Link>
       </h2>

       {event.shortSummary.trim() ? (
        <p className="mt-3.5 line-clamp-2 max-w-[46ch] text-[14.5px] leading-[1.6] text-[#4B5563]">
         {event.shortSummary}
        </p>
       ) : null}

       <dl className="mt-5 grid gap-3 border-t border-[#E5E3DC] pt-4 text-[12.5px] text-[#5B6472] sm:grid-cols-2">
        <div>
         <dt className="text-[#5B6472]">Time</dt>
         <dd className="mt-1 text-[13px] leading-5 text-[#14294B] tabular-nums">
          {rangeLabel}
         </dd>
        </div>
        {event.venue.trim() ? (
         <div>
          <dt className="text-[#5B6472]">Venue</dt>
          <dd className="mt-1 text-[13px] leading-5 text-[#14294B]">
           {event.venue}
          </dd>
         </div>
        ) : null}
       </dl>

       <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link
         href={`/events/${event.slug}`}
         className="group inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-[#14294B] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#0F213D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B]"
        >
         View Event
         <span
          aria-hidden
          className="transition-transform duration-200 group-hover:translate-x-0.5"
         >
          →
         </span>
        </Link>
        <Link
         href="/events"
         className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-[#D5D1C8] bg-[#FAF9F6] px-4 text-[13.5px] font-medium text-[#14294B] transition-colors hover:bg-[#F1F0EC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B]"
        >
         See All Events
        </Link>
       </div>
      </AssemblePlate>

      <Link
       href={`/events/${event.slug}`}
       className="group relative block aspect-[16/10] overflow-hidden rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14294B] lg:col-span-5"
       tabIndex={-1}
       aria-hidden
      >
       {event.coverImage ? (
        <Image
         src={event.coverImage.urls.card}
         alt=""
         fill
         unoptimized
         sizes="(min-width: 1024px) 460px, 100vw"
         onLoad={(loadEvent) => {
          const image = loadEvent.currentTarget as HTMLImageElement;
          if (!image.naturalWidth || !image.naturalHeight) return;
          setCoverInfo({
           id: event.id,
           ratio: image.naturalWidth / image.naturalHeight,
          });
         }}
         className={cn(
          "h-full w-full",
          coverContain
           ? "object-contain p-3"
           : "object-cover object-center",
         )}
        />
       ) : (
         <PhotoPlaceholder
          label="Event photo coming soon"
          bordered={false}
          className="absolute inset-0"
         />
       )}
      </Link>
     </div>
    </div>
   </div>

   <SpotlightStats foundingDate={foundingDate} identityNote={identityNote} />
  </section>
 );
}
