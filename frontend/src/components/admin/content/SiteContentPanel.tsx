"use client";

import { Button, CheckboxField, SectionCard, TextAreaField, TextField } from "../ui";
import { SectionPhotos } from "./SectionPhotos";
import type {
 Highlight,
 PipelineStage,
 SiteContent,
 SocialLink,
 StoryDeckItem,
 WingItem,
} from "@/types/cms";

export type HomepageSectionKey =
 | "notice"
 | "hero"
 | "about"
 | "focus"
 | "pathways"
 | "campus"
 | "gallery"
 | "programmes"
 | "stats"
 | "contact";

const reindex = <T extends { order: number }>(items: T[]): T[] =>
 items.map((item, index) => ({ ...item, order: index }));

export function normalizeSiteContent(content: SiteContent): SiteContent {
 return {
  ...content,
  storyDeck: Array.isArray(content.storyDeck) ? [...content.storyDeck].sort((a, b) => a.order - b.order) : [],
  wings: Array.isArray(content.wings) ? [...content.wings].sort((a, b) => a.order - b.order) : [],
  pipeline: Array.isArray(content.pipeline) ? [...content.pipeline].sort((a, b) => a.order - b.order) : [],
  highlights: Array.isArray(content.highlights) ? [...content.highlights].sort((a, b) => a.order - b.order) : [],
  socialLinks: Array.isArray(content.socialLinks) ? content.socialLinks : [],
  socials: content.socials ?? { facebook: "", linkedin: "", instagram: "", whatsapp: "" },
 };
}

function RowTools({
 index,
 total,
 onUp,
 onDown,
 onRemove,
 removeLabel = "Remove",
}: {
 index: number;
 total: number;
 onUp: () => void;
 onDown: () => void;
 onRemove: () => void;
 removeLabel?: string;
}) {
 return (
  <div className="flex flex-wrap items-center gap-1.5">
   <Button variant="secondary" size="sm" disabled={index === 0} onClick={onUp}>Move Up</Button>
   <Button variant="secondary" size="sm" disabled={index === total - 1} onClick={onDown}>Move Down</Button>
   <Button variant="danger" size="sm" onClick={onRemove}>{removeLabel}</Button>
  </div>
 );
}

export type SiteContentMoveKey =
 | "storyDeck"
 | "wings"
 | "pipeline"
 | "highlights"
 | "socialLinks";

export interface SiteContentFieldsProps {
 section: HomepageSectionKey;
 content: SiteContent;
 update: <K extends keyof SiteContent>(key: K, value: SiteContent[K]) => void;
 moveIn: (
  key: SiteContentMoveKey,
  index: number,
  direction: -1 | 1,
 ) => void;
}

export function SiteContentSectionFields({
 section,
 content,
 update,
 moveIn,
}: SiteContentFieldsProps) {
 return (
  <div className="space-y-5">
   {section === "notice" ? (
   <SectionCard
    title="Top Notice Bar"
    description="The thin dark strip at the very top of every page. Turn it off or leave the text blank to hide it."
   >
    <TextField
     label="Notice Text"
     value={content.announcementText}
     onChange={(e) => update("announcementText", e.target.value)}
     maxLength={300}
     placeholder="Example: Club registration for 2026 is now open!"
    />
    <div className="grid gap-4 sm:grid-cols-2">
     <TextField
      label="Notice Link (optional)"
      value={content.announcementLink}
      onChange={(e) => update("announcementLink", e.target.value)}
      maxLength={600}
      placeholder="https://... or /join"
      hint="Where people go when they click the notice."
     />
     <div className="flex items-end pb-2">
      <CheckboxField
       label="Show Top Notice Bar"
       hint="Uncheck to hide this bar from the website."
       checked={content.announcementIsActive}
       onChange={(e) => update("announcementIsActive", e.target.checked)}
      />
     </div>
    </div>
   </SectionCard>
   ) : null}

   {section === "hero" ? (
   <SectionCard
    title="Homepage Top Section"
    description="The main title, short intro, buttons, and sliding photos visitors see first on the homepage."
   >
    <div className="grid gap-4 sm:grid-cols-2">
     <TextField
      label="Small Text Above Title"
      value={content.heroEyebrow}
      onChange={(e) => update("heroEyebrow", e.target.value)}
      maxLength={120}
      placeholder="Career Club STEC (CCS)"
      hint="Example: Career Club STEC (CCS)"
     />
     <TextField
      label="Main Title"
      value={content.heroHeadline}
      onChange={(e) => update("heroHeadline", e.target.value)}
      maxLength={200}
      placeholder="Connecting Students with Opportunities, Knowledge & Careers."
      hint="Example: Connecting Students with Opportunities, Knowledge & Careers."
     />
    </div>
    <TextAreaField
     label="Short Description"
     rows={3}
     value={content.heroSubheadline}
     onChange={(e) => update("heroSubheadline", e.target.value)}
     maxLength={600}
     placeholder="A student-led career community at Career Club STEC (CCS), Sylhet Textile Engineering College, South Surma, Sylhet."
     hint="1–2 short sentences introducing the club."
    />
    <div className="grid gap-4 sm:grid-cols-2">
     <TextField
      label="Main Button Text"
      value={content.heroPrimaryCtaLabel}
      onChange={(e) => update("heroPrimaryCtaLabel", e.target.value)}
      maxLength={60}
      placeholder="Join the Club"
      hint="Example: Join the Club"
     />
     <TextField
      label="Main Button Link"
      value={content.heroPrimaryCtaUrl}
      onChange={(e) => update("heroPrimaryCtaUrl", e.target.value)}
      maxLength={600}
      placeholder="/join"
      hint="Where this button goes, like /join"
     />
     <TextField
      label="Second Button Text"
      value={content.heroSecondaryCtaLabel}
      onChange={(e) => update("heroSecondaryCtaLabel", e.target.value)}
      maxLength={60}
      placeholder="Explore Events"
      hint="Example: Explore Events"
     />
     <TextField
      label="Second Button Link"
      value={content.heroSecondaryCtaUrl}
      onChange={(e) => update("heroSecondaryCtaUrl", e.target.value)}
      maxLength={600}
      placeholder="/#events"
      hint="Where this button goes, like /#events"
     />
    </div>
    <SectionPhotos section="banner" />
   </SectionCard>
   ) : null}

   {section === "about" ? (
   <SectionCard
    title="Departments & Affiliation Strip"
    description="The thin bar under the homepage top section showing departments, affiliation and chapter status."
   >
    <TextAreaField
     label="Strip Items (separate with commas)"
     rows={2}
     value={content.identityStrip ?? ""}
     onChange={(e) => update("identityStrip", e.target.value)}
     maxLength={600}
     placeholder="Yarn Engineering, Fabric Engineering, Wet Process Engineering, Apparel Engineering, Affiliated with BUTEX, Open to All Batches"
     hint="Separate each item with a comma. Keep the list short so it scrolls neatly on phones."
    />
   </SectionCard>
   ) : null}

   {section === "about" ? (
   <SectionCard
    title="Why Join Now & About the Club"
    description="Heading and paragraph shown on the left side of the Why Join Now roadmap section."
   >
    <TextField
     label="About Title"
     value={content.aboutTitle}
     onChange={(e) => update("aboutTitle", e.target.value)}
     maxLength={160}
     placeholder="Dream → Plan → Achieve"
    />
    <TextAreaField
     label="About Description"
     rows={4}
     value={content.aboutDescription}
     onChange={(e) => update("aboutDescription", e.target.value)}
     maxLength={5000}
     placeholder="Career Club STEC (CCS) is a student-led club founded on 5 March 2026 at Sylhet Textile Engineering College, South Surma, Sylhet. Since launch we have hosted seminars, workshops, and inter-college collaborations, and welcomed the college's 2nd batch at Orientation & Fresher Reception 2026."
    />
   </SectionCard>
   ) : null}

   {section === "campus" ? (
   <SectionCard
    title="Campus Section"
    description="The title, description and photos shown in the Campus section of the homepage."
   >
    <TextField
     label="Campus Title"
     value={content.campusTitle}
     onChange={(e) => update("campusTitle", e.target.value)}
     maxLength={160}
     placeholder="Campus at STEC"
    />
    <TextAreaField
     label="Campus Description"
     rows={3}
     value={content.campusDescription}
     onChange={(e) => update("campusDescription", e.target.value)}
     maxLength={5000}
     placeholder="Classrooms, labs and shared spaces at Sylhet Textile Engineering College, South Surma, Sylhet, where Career Club STEC (CCS) meets, learns and builds."
    />
    <SectionPhotos section="campus" />
   </SectionCard>
   ) : null}

   {section === "gallery" ? (
   <SectionCard
    title="Club Photo Gallery"
    description="Photos and headings shown in the gallery section on the website. Add a caption for each photo so visitors know what they are looking at."
   >
    <TextField
     label="Gallery Title"
     value={content.galleryTitle ?? ""}
     onChange={(e) => update("galleryTitle", e.target.value)}
     maxLength={160}
     placeholder="Moments at Career Club STEC (CCS)"
    />
    <TextAreaField
     label="Gallery Description"
     rows={2}
     value={content.galleryDescription ?? ""}
     onChange={(e) => update("galleryDescription", e.target.value)}
     maxLength={600}
     placeholder="Seminars, workshops, campus moments and student-led events from Career Club STEC (CCS)."
    />
    <SectionPhotos section="gallery" />
   </SectionCard>
   ) : null}

   {section === "programmes" ? (
   <SectionCard
    title="Programmes & Events Section"
    description="The heading and short introduction shown above events and programmes on the homepage."
   >
    <TextField
     label="Section Title"
     value={content.programmesTitle}
     onChange={(e) => update("programmesTitle", e.target.value)}
     maxLength={160}
     placeholder="Events & Programmes"
    />
    <TextAreaField
     label="Section Description"
     rows={3}
     value={content.programmesDescription}
     onChange={(e) => update("programmesDescription", e.target.value)}
     maxLength={5000}
     placeholder="Workshops, seminars, career sessions and campus events — published here as they are announced."
    />
   </SectionCard>
   ) : null}

   {section === "pathways" ? (
   <SectionCard
    title="Choose Your Path (Above Footer)"
    description="Two simple cards shown just above the footer: one for STEC students, one for industry and guests."
   >
    <TextField
     label="Section Title"
     value={content.pathwaysTitle ?? ""}
     onChange={(e) => update("pathwaysTitle", e.target.value)}
     maxLength={160}
     placeholder="Choose Your Path"
    />
    <div className="grid gap-4 border-t border-hairline pt-5 sm:grid-cols-2">
     <TextField
      label="Student Card Title"
      value={content.pathwaysStudentTitle ?? ""}
      onChange={(e) => update("pathwaysStudentTitle", e.target.value)}
      maxLength={120}
      placeholder="For STEC Students"
     />
     <TextField
      label="Guest Card Title"
      value={content.pathwaysGuestTitle ?? ""}
      onChange={(e) => update("pathwaysGuestTitle", e.target.value)}
      maxLength={120}
      placeholder="For Industry & Guests"
     />
     <TextAreaField
      label="Student Card Text"
      rows={3}
      value={content.pathwaysStudentText ?? ""}
      onChange={(e) => update("pathwaysStudentText", e.target.value)}
      maxLength={600}
      placeholder="Every STEC student is a club member by default. Create your student account for workshops, CV clinics, class updates and a study library built around your batch."
     />
     <TextAreaField
      label="Guest Card Text"
      rows={3}
      value={content.pathwaysGuestText ?? ""}
      onChange={(e) => update("pathwaysGuestText", e.target.value)}
      maxLength={600}
      placeholder="Mentor students, host a factory visit, or speak at a session. We would love to hear from you."
     />
    </div>
   </SectionCard>
   ) : null}

   {section === "about" ? (
   <SectionCard
    title="Club Story Cards (01–04)"
    description="Short story cards such as Mission, Vision and Values that visitors can flip through."
    actions={
     <Button
      size="sm"
      disabled={content.storyDeck.length >= 12}
      onClick={() =>
       update("storyDeck", [
        ...content.storyDeck,
        {
         key: "MISSION",
         number: String(content.storyDeck.length + 1).padStart(2, "0"),
         title: "",
         description: "",
         order: content.storyDeck.length,
        } satisfies StoryDeckItem,
       ])
      }
     >
      + Add Story Card
     </Button>
    }
   >
    {content.storyDeck.length === 0 ? <p className="text-sm text-ink-muted">No story cards yet.</p> : (
     <div className="space-y-3">
      {content.storyDeck.map((item, index) => (
       <div key={index} className="space-y-3 border border-hairline bg-canvas-alt p-3">
        <div className="grid gap-3 sm:grid-cols-12">
         <TextField className="sm:col-span-3" label="Label" value={item.key} onChange={(e) => update("storyDeck", reindex(content.storyDeck.map((entry, i) => (i === index ? { ...entry, key: e.target.value } : entry))))} maxLength={40} placeholder="MISSION" />
         <TextField className="sm:col-span-2" label="Number" value={item.number} onChange={(e) => update("storyDeck", reindex(content.storyDeck.map((entry, i) => (i === index ? { ...entry, number: e.target.value } : entry))))} maxLength={8} placeholder="01" />
         <TextField className="sm:col-span-7" label="Card Title" value={item.title} onChange={(e) => update("storyDeck", reindex(content.storyDeck.map((entry, i) => (i === index ? { ...entry, title: e.target.value } : entry))))} maxLength={120} placeholder="Example: Our Mission" />
        </div>
        <TextAreaField label="Description" rows={2} value={item.description} onChange={(e) => update("storyDeck", reindex(content.storyDeck.map((entry, i) => (i === index ? { ...entry, description: e.target.value } : entry))))} maxLength={3000} placeholder="Explain this story card in one or two sentences." />
        <RowTools index={index} total={content.storyDeck.length} onUp={() => moveIn("storyDeck", index, -1)} onDown={() => moveIn("storyDeck", index, 1)} onRemove={() => update("storyDeck", reindex(content.storyDeck.filter((_, i) => i !== index)))} />
       </div>
      ))}
     </div>
    )}
   </SectionCard>
   ) : null}

   {section === "focus" ? (
   <SectionCard
    title="What We Build Together (4 Core Pillars)"
    description="Four practical tracks shown in the 2×2 focus grid on the homepage. The 4 starter pillars are loaded below — change any line or add your own."
    actions={<Button size="sm" disabled={content.wings.length >= 20} onClick={() => update("wings", [...content.wings, { name: "", description: "", order: content.wings.length } satisfies WingItem])}>+ Add Pillar</Button>}
   >
    <div className="grid gap-4 sm:grid-cols-2">
     <TextField
      label="Focus Section Title"
      value={content.pillarsTitle ?? ""}
      onChange={(e) => update("pillarsTitle", e.target.value)}
      maxLength={160}
      placeholder="What We Build Together"
     />
     <TextField
      label="Focus Section Intro"
      value={content.pillarsIntro ?? ""}
      onChange={(e) => update("pillarsIntro", e.target.value)}
      maxLength={600}
      placeholder="Four practical tracks that connect classroom learning to real career confidence."
     />
    </div>
    {content.wings.length === 0 ? <p className="text-sm text-ink-muted">No pillars added yet. Leave empty to show the 4 starter pillars on the homepage, or click + Add Pillar to write your own.</p> : (
     <div className="space-y-3">
      {content.wings.map((item, index) => (
       <div key={index} className="space-y-3 border border-hairline bg-canvas-alt p-3">
        <TextField label="Pillar Title" value={item.name} onChange={(e) => update("wings", reindex(content.wings.map((entry, i) => (i === index ? { ...entry, name: e.target.value } : entry))))} maxLength={100} placeholder="Example: Career Readiness" />
        <TextAreaField label="Short Description" rows={2} value={item.description} onChange={(e) => update("wings", reindex(content.wings.map((entry, i) => (i === index ? { ...entry, description: e.target.value } : entry))))} maxLength={1500} placeholder="Example: CV clinics, LinkedIn audits, and mock interviews that make you ready for recruiters." />
        <RowTools index={index} total={content.wings.length} onUp={() => moveIn("wings", index, -1)} onDown={() => moveIn("wings", index, 1)} onRemove={() => update("wings", reindex(content.wings.filter((_, i) => i !== index)))} />
       </div>
      ))}
     </div>
    )}
   </SectionCard>
   ) : null}

   {section === "focus" ? (
   <SectionCard
    title="Club Roadmap (3 Steps)"
    description="The 3-step journey shown on the homepage under “Why Join Now”. The 3 starter steps are loaded below — change any line or add your own."
    actions={<Button size="sm" disabled={content.pipeline.length >= 12} onClick={() => update("pipeline", [...content.pipeline, { stage: `STEP ${String(content.pipeline.length + 1).padStart(2, "0")}`, title: "", description: "", order: content.pipeline.length } satisfies PipelineStage])}>+ Add Step</Button>}
   >
    {content.pipeline.length === 0 ? <p className="text-sm text-ink-muted">No roadmap steps yet. Leave empty to show the 3 starter steps on the homepage, or click + Add Step to write your own.</p> : (
     <div className="space-y-3">
      {content.pipeline.map((item, index) => (
       <div key={index} className="space-y-3 border border-hairline bg-canvas-alt p-3">
        <div className="grid gap-3 sm:grid-cols-12">
         <TextField className="sm:col-span-3" label="Step Label" value={item.stage} onChange={(e) => update("pipeline", reindex(content.pipeline.map((entry, i) => (i === index ? { ...entry, stage: e.target.value } : entry))))} maxLength={40} placeholder="STEP 01" />
         <TextField className="sm:col-span-9" label="Step Title" value={item.title} onChange={(e) => update("pipeline", reindex(content.pipeline.map((entry, i) => (i === index ? { ...entry, title: e.target.value } : entry))))} maxLength={120} placeholder="Example: Club Founded" />
        </div>
        <TextAreaField label="Description" rows={2} value={item.description} onChange={(e) => update("pipeline", reindex(content.pipeline.map((entry, i) => (i === index ? { ...entry, description: e.target.value } : entry))))} maxLength={1500} placeholder="Example: Founded on 5 March 2026 to connect students with opportunities, knowledge and careers." />
        <RowTools index={index} total={content.pipeline.length} onUp={() => moveIn("pipeline", index, -1)} onDown={() => moveIn("pipeline", index, 1)} onRemove={() => update("pipeline", reindex(content.pipeline.filter((_, i) => i !== index)))} />
       </div>
      ))}
     </div>
    )}
   </SectionCard>
   ) : null}

   {section === "stats" ? (
   <SectionCard
    title="Club Numbers & Highlights"
    description="Short facts and numbers shown under the homepage top section. Add up to 3 to replace the starter line (Club Founded 2026 — College Est. 2025 — 4 Departments — Affiliated with BUTEX). Leave empty to use the starter line."
    actions={<Button size="sm" disabled={content.highlights.length >= 12} onClick={() => update("highlights", [...content.highlights, { label: "", value: "", order: content.highlights.length } satisfies Highlight])}>+ Add Highlight</Button>}
   >
    {content.highlights.length === 0 ? <p className="text-sm text-ink-muted">No highlights yet.</p> : (
     <div className="space-y-3">
      {content.highlights.map((item, index) => (
       <div key={index} className="grid gap-3 border border-hairline bg-canvas-alt p-3 sm:grid-cols-12 sm:items-end">
        <TextField className="sm:col-span-3" label="Number or Value" value={item.value} onChange={(e) => update("highlights", reindex(content.highlights.map((entry, i) => (i === index ? { ...entry, value: e.target.value } : entry))))} maxLength={80} placeholder="500+" />
        <TextField className="sm:col-span-5" label="Label" value={item.label} onChange={(e) => update("highlights", reindex(content.highlights.map((entry, i) => (i === index ? { ...entry, label: e.target.value } : entry))))} maxLength={80} placeholder="Members" />
        <div className="sm:col-span-4 sm:flex sm:justify-end">
         <RowTools index={index} total={content.highlights.length} onUp={() => moveIn("highlights", index, -1)} onDown={() => moveIn("highlights", index, 1)} onRemove={() => update("highlights", reindex(content.highlights.filter((_, i) => i !== index)))} />
        </div>
       </div>
      ))}
     </div>
    )}
   </SectionCard>
   ) : null}

   {section === "contact" ? (
   <SectionCard
    title="Contact, Social Media & Footer"
    description="Contact details, social links and the short tagline shown at the bottom of the website. Empty fields stay hidden."
   >
    <div className="grid gap-4 sm:grid-cols-2">
     <TextField label="Contact Email" type="email" value={content.contactEmail} onChange={(e) => update("contactEmail", e.target.value)} maxLength={254} placeholder="Type the official club email" />
     <TextField label="Contact Phone" value={content.contactPhone} onChange={(e) => update("contactPhone", e.target.value)} maxLength={40} placeholder="+8801XXXXXXXXX" />
    </div>
    <TextField label="Contact Address" value={content.contactAddress} onChange={(e) => update("contactAddress", e.target.value)} maxLength={300} placeholder="Sylhet Textile Engineering College, South Surma, Sylhet" />
    <TextAreaField label="Footer Tagline" rows={2} value={content.footerTagline} onChange={(e) => update("footerTagline", e.target.value)} maxLength={400} placeholder="Learn. Explore. Connect. Grow." />
    <div className="grid gap-4 border-t border-hairline pt-5 sm:grid-cols-2">
     <TextField label="Facebook Link" value={content.socials.facebook} onChange={(e) => update("socials", { ...content.socials, facebook: e.target.value })} maxLength={600} placeholder="https://facebook.com/yourclub" />
     <TextField label="LinkedIn Link" value={content.socials.linkedin} onChange={(e) => update("socials", { ...content.socials, linkedin: e.target.value })} maxLength={600} placeholder="https://linkedin.com/company/yourclub" />
     <TextField label="Instagram Link" value={content.socials.instagram} onChange={(e) => update("socials", { ...content.socials, instagram: e.target.value })} maxLength={600} placeholder="https://instagram.com/yourclub" />
     <TextField label="WhatsApp Link" value={content.socials.whatsapp} onChange={(e) => update("socials", { ...content.socials, whatsapp: e.target.value })} maxLength={600} placeholder="https://wa.me/8801XXXXXXXXX" />
    </div>
    <div className="border-t border-hairline pt-5">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
       <p className="text-sm font-medium text-ink">Other Links (optional)</p>
       <p className="mt-0.5 text-xs leading-5 text-ink-muted">Add any other social or useful links here.</p>
      </div>
      <Button size="sm" disabled={content.socialLinks.length >= 12} onClick={() => update("socialLinks", [...content.socialLinks, { label: "", url: "" } satisfies SocialLink])}>+ Add Link</Button>
     </div>
     {content.socialLinks.length > 0 ? (
      <div className="mt-3 space-y-2">
       {content.socialLinks.map((item, index) => (
        <div key={index} className="grid gap-2 border border-hairline bg-canvas-alt p-3 sm:grid-cols-12 sm:items-end">
         <TextField className="sm:col-span-4" label="Link Name" value={item.label} onChange={(e) => update("socialLinks", content.socialLinks.map((entry, i) => (i === index ? { ...entry, label: e.target.value } : entry)))} maxLength={60} placeholder="YouTube" />
         <TextField className="sm:col-span-6" label="Link URL" value={item.url} onChange={(e) => update("socialLinks", content.socialLinks.map((entry, i) => (i === index ? { ...entry, url: e.target.value } : entry)))} maxLength={600} placeholder="https://youtube.com/..." />
         <div className="sm:col-span-2 sm:flex sm:justify-end"><Button variant="danger" size="sm" onClick={() => update("socialLinks", content.socialLinks.filter((_, i) => i !== index))}>Remove</Button></div>
        </div>
       ))}
      </div>
     ) : null}
    </div>
   </SectionCard>
   ) : null}

   {section === "about" ? (
   <SectionCard
    title="Club Identity & Club Founding Date"
    description="Details that help people identify Career Club STEC (CCS), its 5 March 2026 founding date, and its affiliation with Sylhet Textile Engineering College (Est. 2025) and BUTEX. Donation settings now live in the Donations section of the admin menu."
   >
    <TextAreaField
     label="Club Identity Note"
     rows={2}
     value={content.disambiguationLine}
     onChange={(e) => update("disambiguationLine", e.target.value)}
     maxLength={500}
     placeholder="Career Club STEC (CCS) · Sylhet Textile Engineering College, South Surma, Sylhet."
     hint="Shown near the club identity to distinguish the club from Sylhet Textile Engineering College (Est. 2025) and note the BUTEX affiliation."
    />
    <TextField
     label="Club Founding Date"
     type="date"
     value={content.foundingDate}
     onChange={(e) => update("foundingDate", e.target.value)}
     hint="Club founding date: 5 March 2026. Leave blank to use 5 March 2026."
    />
   </SectionCard>
   ) : null}
  </div>
 );
}
