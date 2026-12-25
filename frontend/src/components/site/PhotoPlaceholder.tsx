import { cn } from "@/lib/cn";

/**
 * Quiet editorial placeholder for empty photo slots: warm surface and woven
 * hairline grid. No broken image icons.
 */
export function PhotoPlaceholder({
 label,
 note,
 className,
 bordered = true,
}: {
 label: string;
 note?: string;
 className?: string;
 bordered?: boolean;
}) {
 return (
  <div
   className={cn(
    "arch-grid relative flex flex-col items-center justify-center gap-2 overflow-hidden bg-surface px-6 py-8 text-center",
    bordered && "border border-hairline",
    className,
   )}
  >
   <span className="text-xs font-medium text-ink-muted">
    {label}
   </span>
   {note ? (
    <span className="max-w-[30ch] text-xs leading-5 text-ink-muted">
     {note}
    </span>
   ) : null}
  </div>
 );
}
