"use client";

import { useState } from "react";
import { MICRO_LABEL } from "../ui";
import { cn } from "@/lib/cn";
import type { MediaSection } from "@/types/cms";
import { PHOTO_SECTION_INFO, SectionPhotos } from "./SectionPhotos";

const SECTIONS: MediaSection[] = ["banner", "campus", "gallery"];

export function MediaPanel() {
 const [section, setSection] = useState<MediaSection>("banner");

 return (
  <div className="space-y-5">
   <div className="border border-hairline bg-canvas p-5">
    <p className={MICRO_LABEL}>All website photos</p>
    <h2 className="mt-1.5 font-display text-xl font-semibold tracking-[-0.015em] text-ink">
     Photos &amp; Banners
    </h2>
    <p className="mt-1 max-w-[75ch] text-[13px] leading-6 text-ink-secondary">
     Manage every photo on the website from here, or upload straight from
     each section in <strong>Homepage &amp; Club Info</strong>. Use{" "}
     <strong>Move Up</strong> / <strong>Move Down</strong> to change the
     order, <strong>Replace Photo</strong> to swap an image, and{" "}
     <strong>Show on Website</strong> to hide or show a photo.
    </p>
    <div
     className="mt-4 flex flex-wrap gap-1.5"
     role="tablist"
     aria-label="Photo sections"
    >
     {SECTIONS.map((key) => {
      const selected = section === key;
      return (
       <button
        key={key}
        type="button"
        role="tab"
        aria-selected={selected}
        onClick={() => setSection(key)}
        className={cn(
         "rounded-lg border px-4 py-2 text-[13px] font-semibold transition-colors",
         selected
          ? "border-navy bg-navy text-canvas"
          : "border-hairline bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink",
        )}
       >
        {PHOTO_SECTION_INFO[key].tab}
       </button>
      );
     })}
    </div>
   </div>

   <div
    role="tabpanel"
    aria-label={PHOTO_SECTION_INFO[section].tab}
   >
    <SectionPhotos key={section} section={section} />
   </div>
  </div>
 );
}
