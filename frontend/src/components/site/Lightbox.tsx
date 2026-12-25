"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { LightboxItem } from "@/types/cms";

/**
 * Higher-contrast cinema-blur lightbox. Fixed blur (never animated) with an
 * opacity fade; Escape closes, arrow keys navigate, focus is restored on close.
 */
export function Lightbox({
 items,
 index,
 onClose,
 onIndexChange,
}: {
 items: LightboxItem[];
 index: number;
 onClose: () => void;
 onIndexChange: (index: number) => void;
}) {
 const closeButtonRef = useRef<HTMLButtonElement | null>(null);
 const stateRef = useRef({ items, index, onClose, onIndexChange });

 useEffect(() => {
  stateRef.current = { items, index, onClose, onIndexChange };
 }, [items, index, onClose, onIndexChange]);

 useEffect(() => {
  const previousFocus =
   document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null;
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  closeButtonRef.current?.focus();

  function handleKeyDown(event: KeyboardEvent) {
   const state = stateRef.current;
   if (event.key === "Escape") {
    event.preventDefault();
    state.onClose();
   } else if (event.key === "ArrowRight" && state.items.length > 1) {
    event.preventDefault();
    state.onIndexChange((state.index + 1) % state.items.length);
   } else if (event.key === "ArrowLeft" && state.items.length > 1) {
    event.preventDefault();
    state.onIndexChange(
     (state.index - 1 + state.items.length) % state.items.length,
    );
   }
  }

  window.addEventListener("keydown", handleKeyDown);
  return () => {
   window.removeEventListener("keydown", handleKeyDown);
   document.body.style.overflow = previousOverflow;
   previousFocus?.focus();
  };
 }, []);

 const item = items[index];
 if (!item) return null;

 const hasMultiple = items.length > 1;

 return (
  <div
   className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-md sm:p-8"
   role="dialog"
   aria-modal="true"
   aria-label={item.title || "Photo viewer"}
   onClick={onClose}
  >
   <div
    className="relative flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-canvas/15 bg-ink text-canvas"
    onClick={(event) => event.stopPropagation()}
   >
    <div className="flex items-center justify-between gap-4 border-b border-canvas/15 px-4 py-3 sm:px-6">
     <p className="text-xs text-canvas/60 tabular-nums">
      {String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
     </p>
     <button
      ref={closeButtonRef}
      type="button"
      onClick={onClose}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-canvas/25 text-canvas transition-colors hover:border-canvas/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
     >
      <span className="sr-only">Close photo viewer</span>
      <svg
       aria-hidden
       viewBox="0 0 20 20"
       className="h-4 w-4"
       fill="none"
       stroke="currentColor"
       strokeWidth="1.5"
      >
       <path d="M4 4l12 12M16 4L4 16" />
      </svg>
     </button>
    </div>

    <div className="relative flex min-h-0 flex-1 items-center justify-center bg-ink">
     <div className="relative aspect-[4/3] max-h-[68vh] w-full">
      <Image
       key={item.id}
       src={item.src}
       alt={item.alt}
       fill
       unoptimized
       sizes="(min-width: 1024px) 80vw, 100vw"
       className="object-contain"
      />
     </div>

     {hasMultiple ? (
      <>
       <button
        type="button"
        onClick={() =>
         onIndexChange((index - 1 + items.length) % items.length)
        }
        className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg border border-canvas/25 bg-ink/60 text-canvas transition-colors hover:border-canvas/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
       >
        <span className="sr-only">Previous photo</span>
        <span aria-hidden>←</span>
       </button>
       <button
        type="button"
        onClick={() => onIndexChange((index + 1) % items.length)}
        className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg border border-canvas/25 bg-ink/60 text-canvas transition-colors hover:border-canvas/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
       >
        <span className="sr-only">Next photo</span>
        <span aria-hidden>→</span>
       </button>
      </>
     ) : null}
    </div>

    {item.title || item.caption ? (
     <div className="border-t border-canvas/15 px-4 py-4 sm:px-6">
      {item.title ? (
       <p className="font-display text-lg font-semibold tracking-[-0.01em] text-canvas">
        {item.title}
       </p>
      ) : null}
      {item.caption ? (
       <p className="mt-1 max-w-[70ch] text-sm leading-6 text-canvas/70">
        {item.caption}
       </p>
      ) : null}
     </div>
    ) : null}
   </div>
  </div>
 );
}
