"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

const FOCUSABLE =
 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Cinema-contrast modal: fixed 14px backdrop blur with opacity-only entrance
 * (blur radius never animates), Escape/scrim/X close, body scroll lock, focus
 * trap and focus restore. `prefers-reduced-motion` is honored globally.
 */
export function CinemaModal({
 open,
 onClose,
 title,
 description,
 children,
 maxWidthClass = "max-w-2xl",
 hideClose = false,
}: {
 open: boolean;
 onClose: () => void;
 title?: string;
 description?: string;
 children: ReactNode;
 maxWidthClass?: string;
 hideClose?: boolean;
}) {
 const panelRef = useRef<HTMLDivElement | null>(null);
 const closeRef = useRef<HTMLButtonElement | null>(null);
 const onCloseRef = useRef(onClose);

 useEffect(() => {
  onCloseRef.current = onClose;
 }, [onClose]);

 useEffect(() => {
  if (!open) return;
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  const focusTimer = window.setTimeout(() => {
   const first = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE);
   (closeRef.current ?? first ?? panelRef.current)?.focus();
  }, 0);

  function handleKeyDown(event: KeyboardEvent) {
   if (event.key === "Escape") {
    event.preventDefault();
    onCloseRef.current();
    return;
   }
   if (event.key !== "Tab") return;
   const panel = panelRef.current;
   if (!panel) return;
   const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => !element.hasAttribute("disabled") && element.getAttribute("aria-hidden") !== "true",
   );
   if (focusables.length === 0) {
    event.preventDefault();
    panel.focus();
    return;
   }
   const first = focusables[0]!;
   const last = focusables[focusables.length - 1]!;
   const active = document.activeElement;
   if (event.shiftKey && (active === first || active === panel)) {
    event.preventDefault();
    last.focus();
   } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
   }
  }

  document.addEventListener("keydown", handleKeyDown);
  return () => {
   window.clearTimeout(focusTimer);
   document.removeEventListener("keydown", handleKeyDown);
   document.body.style.overflow = previousOverflow;
   previousFocus?.focus();
  };
 }, [open]);

 if (!open) return null;

 return (
  <div
   className="ccs-fade-in fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-ink/70 p-4 backdrop-blur-[14px] sm:items-center sm:p-6"
   onMouseDown={(event) => {
    if (event.target === event.currentTarget) onClose();
   }}
  >
   <div
    ref={panelRef}
    role="dialog"
    aria-modal="true"
    aria-label={title}
    tabIndex={-1}
    className={cn(
     "ccs-fade-in relative my-auto w-full overflow-hidden rounded-2xl border border-hairline bg-canvas text-ink outline-none",
     maxWidthClass,
    )}
   >
    {title || !hideClose ? (
     <header className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4 sm:px-6">
      <div>
       {title ? (
        <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
         {title}
        </h2>
       ) : null}
       {description ? (
        <p className="mt-1 max-w-[65ch] text-xs leading-5 text-ink-muted">
         {description}
        </p>
       ) : null}
      </div>
      {!hideClose ? (
       <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hairline text-ink-secondary transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
       >
        <span className="sr-only">Close pop-up</span>
        <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
         <path d="M4 4l12 12M16 4L4 16" />
        </svg>
       </button>
      ) : null}
     </header>
    ) : null}
    <div className="px-5 py-5 sm:px-6">{children}</div>
   </div>
  </div>
 );
}
