"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import {
  formatEventCategory,
  identityItemsFromSettings,
  isEmailAddress,
  isHttpUrl,
  LEADER_GROUP_FALLBACK_HEADING,
  LEADER_GROUP_ORDER,
  leaderGroupLabel,
  PARTNER_TYPE_LABELS,
} from "@/lib/publicContent";
import type {
  Leader,
  PartnerOrg,
  SiteContent,
  WingItem,

  PipelineStage,
} from "@/types/cms";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

const SECTION_PAD = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

function sortByOrder<T extends { order: number }>(items: T[] | undefined): T[] {
  return [...(items ?? [])].sort((a, b) => a.order - b.order);
}

function LeaderCard({ leader }: { leader: Leader }) {
  const metaParts = [leader.department, leader.batchLabel]
    .map((part) => part.trim())
    .filter(Boolean);
  const detailParts = [
    ...metaParts,
    leader.wing.trim() ? leader.wing.trim() : null,
  ].filter(Boolean);
  const linkedinOk = isHttpUrl(leader.linkedinUrl);
  const emailOk = isEmailAddress(leader.email);
  const cardImage = leader.cardImage;
  const photo = leader.photo;

  return (
   <article className="overflow-hidden rounded-2xl border border-hairline bg-canvas">
    <div className="relative aspect-[4/5] overflow-hidden border-b border-hairline bg-surface">
     {cardImage ? (
      <Image
       src={cardImage.urls.card}
       alt={cardImage.altText || leader.name + " profile card"}
       fill
       unoptimized
       sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
       className="object-contain p-3"
      />
     ) : photo ? (
      <Image
       src={photo.urls.portrait}
       alt={photo.altText || leader.name}
       fill
       unoptimized
       sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
       className="object-cover"
      />
     ) : (
      <PhotoPlaceholder
       label="Portrait pending, 4:5"
       bordered={false}
       className="absolute inset-0"
      />
     )}
    </div>
    <div className="p-5 sm:p-6">
     <h3 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
      {leader.name}
     </h3>
     {leader.roleTitle.trim() ? (
      <p className="mt-1.5 text-sm font-medium text-navy">{leader.roleTitle}</p>
     ) : null}
     {detailParts.length > 0 ? (
      <p className="mt-2 text-xs leading-5 text-ink-muted">
       {detailParts.join(" — ")}
      </p>
     ) : null}
     {leader.tenureLabel.trim() ? (
      <p className="mt-1 text-xs text-ink-muted">{leader.tenureLabel}</p>
     ) : null}
     {leader.shortQuote.trim() ? (
      <p className="mt-4 border-l-2 border-navy pl-3 text-sm italic leading-6 text-ink-secondary">
       {leader.shortQuote.trim()}
      </p>
     ) : null}
     {leader.bio.trim() ? (
      <p className="mt-4 whitespace-pre-line text-sm leading-6 text-ink-secondary">
       {leader.bio}
      </p>
     ) : null}
     {linkedinOk || emailOk ? (
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-hairline pt-4 text-[13px] font-medium">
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
         href={"mailto:" + leader.email.trim()}
         className="break-all text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
        >
         {leader.email.trim()}
        </a>
       ) : null}
      </div>
     ) : null}
    </div>
   </article>
  );
}

function PartnerCard({ partner }: { partner: PartnerOrg }) {
  const websiteOk = isHttpUrl(partner.websiteUrl);
  const typeLabel = PARTNER_TYPE_LABELS[partner.type] ?? formatEventCategory(partner.type);

  return (
    <article className="flex h-full flex-col rounded-2xl border border-hairline bg-canvas p-6">
      <div className="relative h-32 w-full overflow-hidden rounded-lg border border-hairline bg-white">
        {partner.logo ? (
          <Image
            src={partner.logo.urls.card}
            alt={partner.logo.altText || partner.name}
            fill
            unoptimized
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-contain p-5 grayscale transition-[filter] duration-300 hover:grayscale-0"
          />
        ) : (
          <PhotoPlaceholder
            label="Logo pending"
            bordered={false}
            className="h-full w-full"
          />
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="rounded-md border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary">
          {typeLabel}
        </span>
      </div>
      <h3 className="mt-3 font-display text-xl font-semibold leading-[1.18] tracking-[-0.02em] text-ink">
        {partner.name}
      </h3>
      {partner.description.trim() ? (
        <p className="mt-2 text-sm leading-6 text-ink-muted">{partner.description}</p>
      ) : null}
      {websiteOk ? (
        <a
          href={partner.websiteUrl.trim()}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
        >
          Visit website
          <span aria-hidden>→</span>
        </a>
      ) : null}
    </article>
  );
}

function AboutSkeleton() {
  return (
    <main className="flex-1">
      <section className="border-b border-hairline bg-canvas-alt">
        <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
          <div className="h-4 w-28 rounded bg-surface" />
          <div className="mt-4 h-11 w-full max-w-xl rounded-xl bg-surface" />
          <div className="mt-4 h-4 w-full max-w-2xl rounded bg-surface" />
        </div>
      </section>
      <section className={cn(SECTION_PAD, "space-y-4 py-10 lg:py-14")}>
        <div className="h-5 w-40 rounded bg-surface" />
        <div className="h-4 w-full max-w-3xl rounded bg-surface" />
        <div className="h-4 w-full max-w-2xl rounded bg-surface" />
      </section>
    </main>
  );
}

export function AboutPage() {
  const [settings, setSettings] = useState<SiteContent | null>(null);
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [partners, setPartners] = useState<PartnerOrg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [siteContent, leadershipResponse, partnersResponse] = await Promise.all([
      api.get<SiteContent>("/public/site-content"),
      api.get<{ items: Leader[] }>("/public/leadership"),
      api.get<{ items: PartnerOrg[] }>("/public/partners"),
    ]);
    return {
      siteContent,
      leaders: leadershipResponse.items ?? [],
      partners: partnersResponse.items ?? [],
    };
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = await load();
        if (!active) return;
        setSettings(result.siteContent);
        setLeaders(result.leaders);
        setPartners(result.partners);
        setError(null);
      } catch (cause) {
        if (!active) return;
        setError(errorMessage(cause));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [load]);

  const retry = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await load();
      setSettings(result.siteContent);
      setLeaders(result.leaders);
      setPartners(result.partners);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, [load]);

  const storyDeck = useMemo(
    () => sortByOrder(settings?.storyDeck),
    [settings],
  );
  const wings = useMemo<WingItem[]>(
    () => sortByOrder(settings?.wings),
    [settings],
  );
  const roadmap = useMemo<PipelineStage[]>(
    () => sortByOrder(settings?.pipeline),
    [settings],
  );
  const identityItems = useMemo(
    () => identityItemsFromSettings(settings),
    [settings],
  );

  const groupedLeaders = useMemo(() => {
    const groups = new Map<string, Leader[]>();
    for (const leader of leaders) {
      const label = leaderGroupLabel(leader.group) || LEADER_GROUP_FALLBACK_HEADING;
      const members = groups.get(label);
      if (members) members.push(leader);
      else groups.set(label, [leader]);
    }
    const legacyRank = new Map<string, number>(
      LEADER_GROUP_ORDER.map((label, index) => [label, index]),
    );
    return [...groups.entries()]
      .map(([label, members]) => ({
        label,
        members: [...members].sort((a, b) => a.displayOrder - b.displayOrder),
      }))
      .sort((a, b) => {
        const aLegacy = legacyRank.get(a.label);
        const bLegacy = legacyRank.get(b.label);
        if (aLegacy !== undefined || bLegacy !== undefined) {
          if (aLegacy === undefined) return 1;
          if (bLegacy === undefined) return -1;
          return aLegacy - bLegacy;
        }
        const aFallback = a.label === LEADER_GROUP_FALLBACK_HEADING;
        const bFallback = b.label === LEADER_GROUP_FALLBACK_HEADING;
        if (aFallback !== bFallback) return aFallback ? 1 : -1;
        return a.label.localeCompare(b.label);
      });
  }, [leaders]);

  const title = settings?.aboutTitle?.trim() || "About Career Club STEC";
  const story = settings?.aboutDescription?.trim() || "";
  const affiliation = settings?.disambiguationLine?.trim() || "";
  const foundingYear = settings?.foundingDate?.trim().slice(0, 4) || "";
  const aviation = [affiliation, identityItems.join(" — ")]
    .filter(Boolean)
    .join(" — ");

  return (
    <div className="flex min-h-screen flex-col bg-canvas-alt">
      <Navbar />
      {loading ? (
        <AboutSkeleton />
      ) : error ? (
        <main className="flex flex-1 items-center justify-center px-5 py-24 sm:px-8">
          <div className="w-full max-w-lg rounded-2xl border border-hairline bg-canvas p-8 sm:p-10">
            <p className="text-sm font-medium text-navy">Career Club STEC</p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-ink">
              About could not load
            </h1>
            <p className="mt-3 text-sm leading-6 text-ink-muted">{error}</p>
            <button type="button" onClick={() => void retry()} className={cn(PRIMARY_BUTTON, "mt-6")}>
              Try again
              <span aria-hidden>→</span>
            </button>
          </div>
        </main>
      ) : (
        <main className="flex-1">
          <section className="border-b border-hairline bg-canvas-alt">
            <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
              <p className="text-sm font-medium text-ink-muted">Career Club STEC</p>
              <h1 className="mt-3 max-w-[20ch] text-balance font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl">
                {title}
              </h1>
              {identityItems.length > 0 ? (
                <ul className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-ink-muted">
                  {identityItems.map((item, index) => (
                    <li
                      key={`${item}-${index}`}
                      className={cn(index > 0 && "sm:border-l sm:border-hairline sm:pl-5")}
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              ) : null}
              {aviation ? (
                <p className="mt-5 max-w-[62ch] text-[15px] leading-7 text-ink-muted">
                  {aviation}
                </p>
              ) : null}
              {foundingYear ? (
                <p className="mt-4 text-sm text-ink-muted tabular-nums">
                  Founded in {foundingYear}
                </p>
              ) : null}
            </div>
          </section>

          <section className={cn(SECTION_PAD, "border-b border-hairline py-12 lg:py-16")}>
            <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-4">
                <h2 className="font-display text-3xl font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-4xl">
                  Our Story
                </h2>
              </div>
              <div className="lg:col-span-8">
                {story ? (
                  <p className="max-w-[64ch] whitespace-pre-line text-[15px] leading-8 text-ink-secondary sm:text-base">
                    {story}
                  </p>
                ) : (
                  <p className="max-w-[56ch] text-[15px] leading-7 text-ink-muted">
                    The club story will appear here once it is added in the admin panel.
                  </p>
                )}
              </div>
            </div>

            {storyDeck.length > 0 ? (
              <div className="mt-10 grid gap-5 border-t border-hairline pt-8 md:grid-cols-2 lg:grid-cols-3">
                {storyDeck.map((item, index) => (
                  <article
                    key={`${item.key}-${index}`}
                    className="rounded-2xl border border-hairline bg-canvas p-6"
                  >
                    {item.key.trim() ? (
                      <p className="text-xs font-medium text-navy">{item.key.trim()}</p>
                    ) : null}
                    <h3 className="mt-2 font-display text-xl font-semibold leading-[1.18] tracking-[-0.02em] text-ink">
                      {item.title.trim() || item.number.trim() || "Club note"}
                    </h3>
                    {item.description.trim() ? (
                      <p className="mt-3 whitespace-pre-line text-sm leading-6 text-ink-muted">
                        {item.description}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : null}
          </section>

          {wings.length > 0 ? (
            <section className="border-b border-hairline bg-canvas">
              <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="max-w-2xl">
                    <h2 className="text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink sm:text-4xl">
                      {settings?.pillarsTitle?.trim() || "What We Do"}
                    </h2>
                    {settings?.pillarsIntro?.trim() ? (
                      <p className="mt-4 max-w-[60ch] text-[15px] leading-7 text-ink-muted">
                        {settings.pillarsIntro}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="mt-8 border-y border-hairline">
                  {wings.map((item, index) => (
                    <article
                      key={`${item.name}-${index}`}
                      className="grid gap-3 border-b border-hairline py-6 last:border-b-0 sm:grid-cols-12 sm:gap-8"
                    >
                      <span className="text-xs font-medium tabular-nums text-ink-muted sm:col-span-1">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:col-span-4 sm:text-2xl">
                        {item.name}
                      </h3>
                      <p className="max-w-[58ch] text-[15px] leading-7 text-ink-muted sm:col-span-7">
                        {item.description}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {roadmap.length > 0 ? (
            <section className="border-b border-hairline bg-canvas">
              <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
                <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink sm:text-4xl">
                  Our Roadmap
                </h2>
                <div className="mt-8 grid gap-6 border-t border-hairline pt-7 sm:grid-cols-3">
                  {roadmap.map((step, index) => (
                    <div key={`${step.stage}-${index}`} className="border-l border-hairline pl-5">
                      {step.stage.trim() ? (
                        <p className="text-xs font-medium text-navy">{step.stage.trim()}</p>
                      ) : null}
                      <h3 className="mt-2 font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-ink-muted">{step.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          <section className="border-b border-hairline bg-canvas-alt">
            <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
              <h2 className="text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink sm:text-4xl">
                Leadership &amp; Team
              </h2>
              {groupedLeaders.length === 0 ? (
                <div className="mt-8 rounded-2xl border border-dashed border-line-strong bg-canvas px-6 py-10">
                  <p className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
                    Club leaders will appear here
                  </p>
                  <p className="mt-2 max-w-[54ch] text-sm leading-6 text-ink-muted">
                    Club leaders will be listed once they are added in the admin panel.
                  </p>
                </div>
              ) : (
                <div className="mt-10 space-y-12">
                  {groupedLeaders.map((group) => (
                    <div key={group.label}>
                      <div className="flex items-baseline justify-between gap-4 border-b border-hairline pb-4">
                        <h3 className="font-display text-2xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
                          {group.label}
                        </h3>
                        <span className="text-sm text-ink-muted tabular-nums">
                          {group.members.length}
                        </span>
                      </div>
                      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {group.members.map((leader) => (
                          <LeaderCard key={leader.id} leader={leader} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className={cn(SECTION_PAD, "py-12 lg:py-16")}>
            <h2 className="text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink sm:text-4xl">
              Partners &amp; Collaborators
            </h2>
            {partners.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-dashed border-line-strong bg-canvas px-6 py-10">
                <p className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
                  Partners will appear here
                </p>
                <p className="mt-2 max-w-[54ch] text-sm leading-6 text-ink-muted">
                  Partner clubs, associations and organisations will be listed once they are
                  added in the admin panel.
                </p>
              </div>
            ) : (
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {partners.map((partner) => (
                  <PartnerCard key={partner.id} partner={partner} />
                ))}
              </div>
            )}
          </section>
        </main>
      )}
      <Footer settings={settings} />
    </div>
  );
}
