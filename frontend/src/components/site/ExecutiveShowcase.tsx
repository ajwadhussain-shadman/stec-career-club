"use client";

import { useCallback, useEffect, useState } from "react";
import { AssembleSection } from "@/components/SuitAssemble";
import { AdminInlineLink } from "./AdminInlineLink";
import { LeaderCard, LeaderModal } from "./LeadershipCards";
import { api, errorMessage } from "@/lib/api";
import type { Leader } from "@/types/cms";

const TITLE = "People Who Lead the Club";
const SUBTITLE =
 "Meet the students who plan, coordinate, and guide the club's work.";

export function ExecutiveShowcase() {
 const [members, setMembers] = useState<Leader[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [selected, setSelected] = useState<Leader | null>(null);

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

 const emptyState = loading ? (
  <div
   className="flex flex-nowrap gap-4 overflow-hidden sm:gap-5"
   aria-busy="true"
   aria-label="Loading club leaders"
  >
   {[0, 1, 2].map((index) => (
    <div
     key={index}
     className="aspect-[4/5] w-[220px] shrink-0 rounded-2xl bg-surface sm:w-[235px] lg:w-[245px]"
    />
   ))}
  </div>
 ) : error ? (
  <div className="flex flex-col gap-3 rounded-2xl border border-hairline bg-canvas-alt px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
   <p role="alert" className="max-w-[54ch] text-[13.5px] leading-[1.55] text-ink-muted">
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
    className="inline-flex h-9 w-fit shrink-0 items-center justify-center rounded-lg border border-line-strong bg-canvas px-3.5 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-navy hover:text-navy"
   >
    Try Again
   </button>
  </div>
 ) : (
  <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong bg-canvas px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
   <p className="max-w-[54ch] text-[13.5px] leading-[1.55] text-ink-muted">
    Club leaders will appear here once profiles are added in the admin panel.
   </p>
   <AdminInlineLink label="Add club leaders" />
  </div>
 );

 return (
  <>
   <AssembleSection
    id="leadership"
    title={TITLE}
    subtitle={SUBTITLE}
    seeAllHref="/leadership"
    sectionClassName="bg-canvas-alt"
    itemCount={loading || error ? 0 : members.length}
    empty={emptyState}
   >
    {members.map((leader) => (
     <LeaderCard
      key={leader.id}
      leader={leader}
      onOpen={setSelected}
      className="w-[220px] shrink-0 sm:w-[235px] lg:w-[245px]"
     />
    ))}
   </AssembleSection>
   <LeaderModal leader={selected} onClose={() => setSelected(null)} />
  </>
 );
}
