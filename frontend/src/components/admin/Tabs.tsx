"use client";

import { cn } from "@/lib/cn";

export interface TabItem<T extends string> {
 value: T;
 label: string;
}

/** Tabs with a shared sliding underline indicator (Instrument Sans labels). */
export function SlidingTabs<T extends string>({
 tabs,
 active,
 onChange,
 ariaLabel,
}: {
 tabs: readonly TabItem<T>[];
 active: T;
 onChange: (value: T) => void;
 ariaLabel: string;
}) {
 const activeIndex = Math.max(
  0,
  tabs.findIndex((tab) => tab.value === active),
 );
 const count = tabs.length;

 return (
  <div
   role="tablist"
   aria-label={ariaLabel}
   className="no-scrollbar overflow-x-auto border-b border-hairline"
  >
   <div
    className="relative grid min-w-[640px]"
    style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
   >
    {tabs.map((tab) => {
     const selected = tab.value === active;
     return (
      <button
       key={tab.value}
       type="button"
       role="tab"
       aria-selected={selected}
       onClick={() => onChange(tab.value)}
       className={cn(
        "whitespace-nowrap px-3 py-3 text-center font-display text-[13px] font-semibold tracking-[-0.005em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
        selected ? "text-ink" : "text-ink-muted hover:text-ink",
       )}
      >
       {tab.label}
      </button>
     );
    })}
    <span
     aria-hidden
     className="absolute bottom-0 left-0 h-0.5 bg-navy transition-transform duration-300 ease-out"
     style={{
      width: `${100 / count}%`,
      transform: `translateX(${activeIndex * 100}%)`,
     }}
    />
   </div>
  </div>
 );
}
