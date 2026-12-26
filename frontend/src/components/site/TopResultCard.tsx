"use client";

import Image from "next/image";
import { resultDepartmentLabel } from "@/lib/results";
import { cn } from "@/lib/cn";
import type { LightboxItem } from "@/types/cms";
import type { TopResult } from "@/types/results";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

export function TopResultCard({
 result,
 onOpen,
 className,
}: {
 result: TopResult;
 onOpen?: (result: TopResult) => void;
 className?: string;
}) {
 if (result.entryType === "RESULT_CARD") {
  const meta = [
   resultDepartmentLabel(result.department),
   result.batchLabel.trim(),
   result.levelTerm.trim(),
  ]
   .filter(Boolean)
   .join(" — ");

  return (
   <article
    className={cn(
     "flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas",
     className,
    )}
   >
    <button
     type="button"
     onClick={() => onOpen?.(result)}
     disabled={!onOpen}
     className="group relative block aspect-[4/5] w-full overflow-hidden border-b border-hairline bg-gradient-to-b from-surface to-ink/10 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy"
     aria-label={`View result card: ${result.title || "Top result"}`}
    >
     {result.photo ? (
      <Image
       src={result.photo.urls.card}
       alt={result.photo.altText || result.title || "Top result card"}
       fill
       unoptimized
       sizes="(min-width: 1024px) 300px, (min-width: 640px) 260px, 240px"
       className="object-contain p-2 sm:p-3"
      />
     ) : (
      <PhotoPlaceholder
       label="Result card coming soon"
       department={result.department}
       bordered={false}
       className="absolute inset-0"
      />
     )}
    </button>
    <div className="flex flex-1 flex-col p-3.5 sm:p-4">
     {result.rankLabel.trim() ? (
      <span className="mb-2 inline-flex w-fit rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
       {result.rankLabel.trim()}
      </span>
     ) : null}
     <h3 className="font-display text-[14px] font-semibold leading-[1.3] text-ink sm:text-[15px]">
      {result.title || "Top Result"}
     </h3>
     {meta ? (
      <p className="mt-1.5 text-[12.5px] leading-[1.45] text-ink-muted sm:text-[13px]">
       {meta}
      </p>
     ) : null}
     {result.note.trim() ? (
      <p className="mt-2 line-clamp-2 text-[12.5px] leading-[1.5] text-ink-muted sm:text-[13px]">
       {result.note.trim()}
      </p>
     ) : null}
    </div>
   </article>
  );
 }

 const badge = [result.rankLabel.trim(), result.levelTerm.trim()]
  .filter(Boolean)
  .join(" · ");
 const meta = [resultDepartmentLabel(result.department), result.batchLabel.trim()]
  .filter(Boolean)
  .join(" — ");

 return (
  <article
   className={cn(
    "flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas",
    className,
   )}
  >
   {result.photo ? (
    <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-hairline bg-surface">
     <Image
      src={result.photo.urls.card}
      alt={result.photo.altText || result.studentName || "Top student"}
      fill
      unoptimized
      sizes="(min-width: 1024px) 300px, (min-width: 640px) 260px, 240px"
      className="object-cover object-top"
     />
    </div>
   ) : (
    <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-hairline">
     <PhotoPlaceholder
      label="Student photo coming soon"
      department={result.department}
      bordered={false}
      className="absolute inset-0"
     />
    </div>
   )}
   <div className="flex flex-1 flex-col p-3.5 sm:p-4">
    {badge ? (
     <span className="inline-flex w-fit rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-navy">
      {badge}
     </span>
    ) : null}
    <h3 className="mt-2 font-display text-[14px] font-semibold leading-[1.3] text-ink sm:text-[15px]">
     {result.studentName || "Top Student"}
    </h3>
    {meta ? (
     <p className="mt-1 text-[12.5px] leading-[1.45] text-ink-secondary sm:text-[13px]">
      {meta}
     </p>
    ) : null}
    {result.gpa.trim() ? (
     <p className="mt-2.5 flex items-baseline gap-2">
      <span className="text-[11px] font-medium text-ink-muted">
       GPA / CGPA
      </span>
      <span className="font-display text-lg font-semibold tabular-nums tracking-[-0.02em] text-ink">
       {result.gpa}
      </span>
     </p>
    ) : null}
    {result.note.trim() ? (
     <p className="mt-2 line-clamp-3 text-[12.5px] leading-[1.5] text-ink-muted sm:text-[13px]">
      {result.note.trim()}
     </p>
    ) : null}
   </div>
  </article>
 );
}

export function topResultLightboxItems(results: TopResult[]): LightboxItem[] {
 return results
  .filter((item) => item.entryType === "RESULT_CARD" && item.photo)
  .map((item) => ({
   id: item.id,
   src: item.photo!.urls.banner,
   title: item.title || "Top Result",
   caption: [
    resultDepartmentLabel(item.department),
    item.batchLabel,
    item.levelTerm,
   ]
    .filter(Boolean)
    .join(" — "),
   alt: item.photo!.altText || item.title || "Top result card",
  }));
}
