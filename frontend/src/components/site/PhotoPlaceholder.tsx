import {
  DepartmentBadge,
  PlainWeaveMark,
  getDepartmentBadgeKey,
  type DepartmentBadgeKey,
} from "@/components/TextileMarks";
import { cn } from "@/lib/cn";

/**
 * Quiet editorial placeholder for empty photo slots: warm paper surface with
 * a woven plain-weave texture, optional department emblem, and no broken
 * image icons or aspect-ratio labels.
 */
export function PhotoPlaceholder({
  label,
  note,
  badge,
  department,
  className,
  bordered = true,
  compact = false,
}: {
  label: string;
  note?: string;
  badge?: DepartmentBadgeKey | null;
  department?: string | null;
  className?: string;
  bordered?: boolean;
  compact?: boolean;
}) {
  const resolvedBadge = badge ?? getDepartmentBadgeKey(department);
  const emblemColor = "text-[#14294B]/70";
  // Overlay callers pass `absolute inset-0`; keep `relative` only for
  // standalone frames so Tailwind's position utilities cannot conflict.
  const positionClass = /(?:^|\s)absolute(?:\s|$)/.test(className ?? "")
    ? null
    : "relative";

  if (compact) {
    return (
      <div
        className={cn(
          "textile-plain-weave flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#F4F3EE] px-2 py-1.5 text-center text-[#14294B]",
          positionClass,
          bordered && "rounded-md border border-[#E5E3DC]",
          className,
        )}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-1 rounded-md border border-dashed border-[#14294B]/12"
        />
        <span className="relative flex min-w-0 items-center justify-center gap-1.5">
          {resolvedBadge ? (
            <DepartmentBadge
              badge={resolvedBadge}
              size={16}
              className={emblemColor}
            />
          ) : (
            <PlainWeaveMark size={14} className={emblemColor} />
          )}
          <span className="min-w-0 break-words text-[10.5px] font-medium leading-[1.2] text-[#5B6472]">
            {label}
          </span>
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "textile-plain-weave flex flex-col items-center justify-center gap-2.5 overflow-hidden bg-[#F4F3EE] px-5 py-6 text-center text-[#14294B]",
        positionClass,
        bordered && "rounded-md border border-[#E5E3DC]",
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-1.5 rounded-md border border-dashed border-[#14294B]/12 sm:inset-2"
      />
      {resolvedBadge ? (
        <DepartmentBadge
          badge={resolvedBadge}
          size={38}
          className="relative text-[#14294B]"
        />
      ) : (
        <PlainWeaveMark size={24} className="relative text-[#14294B]/65" />
      )}
      <span className="relative flex flex-col items-center gap-1">
        <span className="text-[12px] font-medium leading-[1.3] text-[#5B6472]">
          {label}
        </span>
        {note ? (
          <span className="max-w-[32ch] text-[11.5px] leading-[1.45] text-[#5B6472]">
            {note}
          </span>
        ) : null}
      </span>
    </div>
  );
}
