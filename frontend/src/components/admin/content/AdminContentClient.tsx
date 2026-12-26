"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Button, INPUT_CLASS, Notice } from "../ui";
import { useToast } from "../Toast";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";
import {
  normalizeSiteContent,
  SiteContentSectionFields,
  type HomepageSectionKey,
  type SiteContentMoveKey,
} from "./SiteContentPanel";
import { BrandingPanel } from "./BrandingPanel";
import { EventsPanel } from "./EventsPanel";
import { MediaPanel } from "./MediaPanel";
import {
  BlogNoticesPanel,
  LeadershipPanel,
  PartnersPanel,
} from "./PeoplePartnersPanels";
import { ContactInboxPanel } from "./ContactInboxPanel";
import type {
  Highlight,
  PipelineStage,
  SiteContent,
  SocialLink,
  StoryDeckItem,
  WingItem,
} from "@/types/cms";

type ListSectionKey =
  | "events"
  | "leadership"
  | "blog"
  | "partners"
  | "messages"
  | "photos";

type SectionKey = HomepageSectionKey | ListSectionKey | "branding";

const BRANDING_SECTION: SectionDef = {
  key: "branding",
  label: "Logos & Branding",
  description:
    "Upload and manage the Navbar and Footer logos separately, with independent alt text and white-tile previews.",
};

interface SectionDef {
  key: SectionKey;
  label: string;
  description: string;
  autoSave?: boolean;
}

const HOMEPAGE_SECTIONS: SectionDef[] = [
  {
    key: "notice",
    label: "Top Notice Bar",
    description:
      "The thin strip at the very top of the website. Leave the text blank or turn it off to hide it.",
  },
  {
    key: "hero",
    label: "Hero & Banner Photos",
    description:
      "The small text, main title, short intro, two buttons and sliding banner photos visitors see first.",
    autoSave: true,
  },
  {
    key: "about",
    label: "About & Club Story",
    description:
      "The club story, mission, vision, values, club founding date (5 March 2026), college identity (Est. 2025), affiliation strip and remaining STEC / BUTEX identity copy.",
  },
  {
    key: "focus",
    label: "Wings, Focus & Roadmap",
    description:
      "The four practical focus pillars and the three-step club roadmap.",
  },
  {
    key: "campus",
    label: "Campus Section",
    description:
      "The campus heading, short description and campus photos shown on the homepage.",
    autoSave: true,
  },
  {
    key: "gallery",
    label: "Photo Gallery",
    description:
      "Gallery heading, description, photos, captions and the order photos appear in.",
    autoSave: true,
  },
  {
    key: "programmes",
    label: "Events & Programmes Text",
    description:
      "The heading and short introduction shown above the events list on the homepage.",
  },
  {
    key: "stats",
    label: "Club Stats / Numbers",
    description:
      "Short numbers and facts shown under the homepage top section. Add, edit or reorder them here.",
  },
  {
    key: "pathways",
    label: "Choose Your Path",
    description:
      "The two cards shown just above the footer: one for STEC students and one for industry and guests.",
  },
  {
    key: "contact",
    label: "Contact, Socials & Footer",
    description:
      "Contact email, phone, address, social links, extra links and the short footer line.",
  },
];

const LIST_SECTIONS: SectionDef[] = [
  {
    key: "events",
    label: "Events & Programmes",
    description:
      "Add and edit events and programmes, change their order, and review ideas sent in by CRs.",
    autoSave: true,
  },
  {
    key: "leadership",
    label: "People Who Lead the Club",
    description:
      "Advisors, executive committee members and founders, including photos, ready-made cards and homepage visibility.",
    autoSave: true,
  },
  {
    key: "blog",
    label: "News & Notices",
    description:
      "News posts and club notices for the website and student portal.",
    autoSave: true,
  },
  {
    key: "partners",
    label: "Partners",
    description:
      "Partner clubs, associations, companies and MOUs with their logos and order.",
    autoSave: true,
  },
  {
    key: "messages",
    label: "Messages from Visitors",
    description:
      "Messages sent through the Contact page. Mark them read, handled or search older messages.",
    autoSave: true,
  },
  {
    key: "photos",
    label: "All Photos",
    description:
      "Overview of banner, campus and gallery photos with ordering, visibility and photo fit controls.",
    autoSave: true,
  },
];

const SECTION_GROUPS = [
  { id: "branding" as const, heading: "Branding", items: [BRANDING_SECTION] },
  { id: "homepage" as const, heading: "Homepage Sections", items: HOMEPAGE_SECTIONS },
  { id: "lists" as const, heading: "Lists & Messages", items: LIST_SECTIONS },
];

const ALL_SECTIONS = [BRANDING_SECTION, ...HOMEPAGE_SECTIONS, ...LIST_SECTIONS];
const AUTO_SAVE_NOTE =
  "Photos and list changes save automatically when you upload or press Save inside the item.";

function isHomepageKey(key: SectionKey): key is HomepageSectionKey {
  return HOMEPAGE_SECTIONS.some((item) => item.key === key);
}

function resolveSection(value: string | null): SectionKey {
  if (value && ALL_SECTIONS.some((item) => item.key === value)) {
    return value as SectionKey;
  }
  return "notice";
}

export function AdminContentClient() {
  const searchParams = useSearchParams();
  const [activeSection, setActiveSection] = useState<SectionKey>(() =>
    resolveSection(searchParams.get("section")),
  );
  const { toast } = useToast();

  const [content, setContent] = useState<SiteContent | null>(null);
  const [savedContent, setSavedContent] = useState<SiteContent | null>(null);
  const [siteLoading, setSiteLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useUnsavedChanges(dirty && !saving);

  const activeDef =
    ALL_SECTIONS.find((item) => item.key === activeSection) ?? ALL_SECTIONS[0]!;
  const activeIsHomepage = isHomepageKey(activeSection);

  const fetchContent = useCallback(async () => {
    try {
      const response = await api.get<{ content: SiteContent }>("/admin/content");
      return { content: normalizeSiteContent(response.content), error: null as string | null };
    } catch (cause) {
      return { content: null as SiteContent | null, error: errorMessage(cause) };
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const result = await fetchContent();
      if (!active) return;
      if (result.content) {
        setContent(result.content);
        setSavedContent(result.content);
        setDirty(false);
        setLoadError(null);
      } else {
        setLoadError(result.error);
      }
      setSiteLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [fetchContent, reloadKey]);

  function retryLoad() {
    setSiteLoading(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  function chooseSection(next: SectionKey) {
    setActiveSection(next);
    const params = new URLSearchParams(window.location.search);
    params.set("section", next);
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}`,
    );
    window.scrollTo({ top: 0 });
  }

  function update<K extends keyof SiteContent>(key: K, value: SiteContent[K]) {
    setContent((previous) => (previous ? { ...previous, [key]: value } : previous));
    setDirty(true);
  }

  function moveIn<T extends { order: number }>(
    key: SiteContentMoveKey,
    index: number,
    direction: -1 | 1,
  ) {
    if (!content) return;
    const list = content[key] as Array<T | SocialLink>;
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    const reindexed = (items: Array<T & { order: number }>) =>
      items.map((item, itemIndex) => ({ ...item, order: itemIndex }));
    update(
      key,
      (key === "socialLinks" ? next : reindexed(next as Array<T & { order: number }>)) as SiteContent[typeof key],
    );
  }

  function discardChanges() {
    if (!savedContent || saving) return;
    setContent(savedContent);
    setDirty(false);
    toast("Unsaved changes discarded.", "success");
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content || saving) return;
    setSaving(true);
    try {
      const payload = {
        heroEyebrow: content.heroEyebrow,
        heroHeadline: content.heroHeadline,
        heroSubheadline: content.heroSubheadline,
        heroPrimaryCtaLabel: content.heroPrimaryCtaLabel,
        heroPrimaryCtaUrl: content.heroPrimaryCtaUrl,
        heroSecondaryCtaLabel: content.heroSecondaryCtaLabel,
        heroSecondaryCtaUrl: content.heroSecondaryCtaUrl,
        announcementText: content.announcementText,
        announcementLink: content.announcementLink,
        announcementIsActive: content.announcementIsActive,
        aboutTitle: content.aboutTitle,
        aboutDescription: content.aboutDescription,
        campusTitle: content.campusTitle,
        campusDescription: content.campusDescription,
        programmesTitle: content.programmesTitle,
        programmesDescription: content.programmesDescription,
        pillarsTitle: content.pillarsTitle ?? "",
        pillarsIntro: content.pillarsIntro ?? "",
        pathwaysTitle: content.pathwaysTitle ?? "",
        pathwaysStudentTitle: content.pathwaysStudentTitle ?? "",
        pathwaysStudentText: content.pathwaysStudentText ?? "",
        pathwaysGuestTitle: content.pathwaysGuestTitle ?? "",
        pathwaysGuestText: content.pathwaysGuestText ?? "",
        galleryTitle: content.galleryTitle ?? "",
        galleryDescription: content.galleryDescription ?? "",
        identityStrip: content.identityStrip ?? "",
        storyDeck: content.storyDeck.map((item: StoryDeckItem, index: number) => ({
          key: item.key.trim(),
          number: item.number.trim(),
          title: item.title.trim(),
          description: item.description.trim(),
          order: index,
        })),
        wings: content.wings.map((item: WingItem, index: number) => ({
          name: item.name.trim(),
          description: item.description.trim(),
          order: index,
        })),
        pipeline: content.pipeline.map((item: PipelineStage, index: number) => ({
          stage: item.stage.trim(),
          title: item.title.trim(),
          description: item.description.trim(),
          order: index,
        })),
        highlights: content.highlights
          .filter((item: Highlight) => item.label.trim() !== "" || item.value.trim() !== "")
          .map((item: Highlight, index: number) => ({
            label: item.label.trim(),
            value: item.value.trim(),
            order: index,
          })),
        contactEmail: content.contactEmail,
        contactPhone: content.contactPhone,
        contactAddress: content.contactAddress,
        socialLinks: content.socialLinks
          .filter((item: SocialLink) => item.label.trim() !== "" || item.url.trim() !== "")
          .map((item: SocialLink) => ({ label: item.label.trim(), url: item.url.trim() })),
        socials: {
          facebook: content.socials.facebook.trim(),
          linkedin: content.socials.linkedin.trim(),
          instagram: content.socials.instagram.trim(),
          whatsapp: content.socials.whatsapp.trim(),
        },
        footerTagline: content.footerTagline,
        disambiguationLine: content.disambiguationLine,
        foundingDate: content.foundingDate.trim(),
      };
      const response = await api.put<{ content: SiteContent }>("/admin/content", payload);
      const normalized = normalizeSiteContent(response.content);
      setContent(normalized);
      setSavedContent(normalized);
      setDirty(false);
      toast("Saved. The website will show your changes the next time it loads.", "success");
    } catch (cause) {
      toast(errorMessage(cause), "error");
    } finally {
      setSaving(false);
    }
  }

  function renderSectionHeader() {
    return (
      <div className="sticky top-24 z-10 -mx-1 border-b border-hairline bg-canvas-alt/95 px-1 py-3 backdrop-blur-sm sm:top-16">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-semibold leading-snug tracking-[-0.015em] text-ink">
                {activeDef.label}
              </h2>
              {activeIsHomepage && dirty ? (
                <span className="inline-flex rounded-md border border-hairline bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                  Unsaved
                </span>
              ) : null}
            </div>
            <p className="mt-1 max-w-[68ch] text-[13px] leading-5 text-ink-secondary">
              {activeDef.description}
            </p>
            {activeDef.autoSave ? (
              <p className="mt-1 max-w-[68ch] text-xs leading-5 text-ink-muted">
                {AUTO_SAVE_NOTE}
              </p>
            ) : null}
          </div>
          {activeIsHomepage ? (
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              {dirty ? (
                <button
                  type="button"
                  onClick={discardChanges}
                  disabled={saving}
                  className="text-xs font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Discard Changes
                </button>
              ) : null}
              <Button
                type="submit"
                variant={dirty ? "primary" : "secondary"}
                disabled={saving || !dirty || siteLoading || !content}
              >
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-6">
      <aside className="hidden xl:block">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] w-56 overflow-y-auto border-r border-hairline bg-canvas py-3 pr-2 xl:w-60">
          <p className="px-3 pb-2 text-[11px] font-medium text-ink-muted">
            Sections
          </p>
          {SECTION_GROUPS.map((group) => (
            <div key={group.id} className="mb-4 last:mb-0">
              <p className="px-3 pb-1.5 text-xs font-medium text-ink-muted">
                {group.heading}
              </p>
              <nav aria-label={group.heading} className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const active = item.key === activeSection;
                  const showUnsaved = group.id === "homepage" && dirty;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => chooseSection(item.key)}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "flex w-full items-center gap-2 border-l-2 px-3 py-2 text-left text-[13px] font-medium transition-colors",
                        active
                          ? "border-navy bg-surface text-ink"
                          : "border-transparent text-ink-secondary hover:bg-canvas-alt hover:text-ink",
                      )}
                    >
                      <span className="min-w-0 flex-1 leading-5">{item.label}</span>
                      {showUnsaved ? (
                        <span className="shrink-0 rounded-md border border-hairline bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                          Unsaved
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </aside>

      <div className="min-w-0">
        <div className="mb-4 xl:hidden">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink-secondary">
              Choose Section
            </span>
            <select
              value={activeSection}
              onChange={(event) => chooseSection(event.target.value as SectionKey)}
              className={cn(INPUT_CLASS, "appearance-auto")}
            >
              {SECTION_GROUPS.map((group) => (
                <optgroup key={group.id} label={group.heading}>
                  {group.items.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        </div>

        {activeIsHomepage ? (
          <form onSubmit={handleSave} noValidate>
            {renderSectionHeader()}
            <div className="pt-5">
              {siteLoading ? (
                <div className="space-y-4" aria-busy="true">
                  <div className="h-8 w-48 animate-pulse rounded bg-surface" />
                  <div className="h-64 animate-pulse border border-hairline bg-surface/60" />
                  <div className="h-40 animate-pulse border border-hairline bg-surface/60" />
                </div>
              ) : loadError || !content ? (
                <div className="space-y-4">
                  <Notice tone="error">
                    {loadError ?? "We couldn't load the website text. Please try again."}
                  </Notice>
                  <Button variant="secondary" onClick={retryLoad}>
                    Try Again
                  </Button>
                </div>
              ) : (
                <SiteContentSectionFields
                  section={activeSection}
                  content={content}
                  update={update}
                  moveIn={moveIn}
                />
              )}
            </div>
          </form>
        ) : (
          <>
            {renderSectionHeader()}
            <div className="pt-5">
              {activeSection === "branding" ? <BrandingPanel /> : null}
              {activeSection === "events" ? <EventsPanel /> : null}
              {activeSection === "leadership" ? <LeadershipPanel /> : null}
              {activeSection === "blog" ? <BlogNoticesPanel /> : null}
              {activeSection === "partners" ? <PartnersPanel /> : null}
              {activeSection === "messages" ? <ContactInboxPanel /> : null}
              {activeSection === "photos" ? <MediaPanel /> : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
