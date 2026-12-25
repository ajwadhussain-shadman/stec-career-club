"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, CheckboxField, MICRO_LABEL, Notice, SectionCard, SelectField, TextAreaField, TextField } from "../ui";
import { ConfirmDialog } from "../ConfirmDialog";
import { ImageUploader, type UploadHelpers } from "../ImageUploader";
import { useToast } from "../Toast";
import { DragGrip, MoveButtons, useReorder } from "../useReorder";
import { api, errorMessage, uploadWithProgress } from "@/lib/api";
import { cn } from "@/lib/cn";
import { dhakaInputToIso, formatDhakaDateTime, toDhakaInputValue } from "@/lib/dhakaTime";
import { LEADER_GROUP_FALLBACK_HEADING, leaderGroupLabel } from "@/lib/publicContent";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";
import type {
 AdminAnnouncement, AdminBlogPost, AdminCohort, AdminPartner, Leader, PartnerType,
} from "@/types/admin";

const LEADER_ROLE_SUGGESTIONS = [
 "Executive Committee",
 "Advisor",
 "Founder",
 "Sub-Committee",
] as const;
const LEADER_ROLE_DATALIST_ID = "leader-role-suggestions";
const PARTNER_TYPES: PartnerType[] = ["CLUB", "ASSOCIATION", "CORPORATE", "MOU"];
const PARTNER_TYPE_LABEL: Record<PartnerType, string> = {
 CLUB: "Partner Club",
 ASSOCIATION: "Association",
 CORPORATE: "Corporate Partner",
 MOU: "MOU / Agreement",
};
const BLOG_CATEGORY_LABEL: Record<AdminBlogPost["category"], string> = {
 CAREER_TIPS: "Career Tips",
 EVENT_RECAP: "Event Recap",
 RESEARCH: "Research",
 NOTICE: "Notice",
};
const BLOG_STATUS_LABEL: Record<AdminBlogPost["status"], string> = {
 DRAFT: "Draft",
 PUBLISHED: "Published",
};
const ANNOUNCEMENT_SCOPE_LABEL: Record<AdminAnnouncement["scope"], string> = {
 PUBLIC: "Everyone",
 ALL_STUDENTS: "All students",
 COHORT: "One batch",
};
const DEPARTMENT_LABEL: Record<AdminCohort["department"], string> = {
 YARN: "Yarn",
 FABRIC: "Fabric",
 WET_PROCESS: "Wet Process",
 APPAREL: "Apparel",
};

async function uploadSingleImage<T>(path: string, file: File, helpers: UploadHelpers, altText?: string): Promise<T> {
 const formData = new FormData();
 formData.append("image", file);
 if (altText && altText.trim()) formData.append("altText", altText.trim());
 return uploadWithProgress<T>(path, formData, helpers.onProgress);
}

/* -------------------------------------------------------------------------- */
/*                Leadership                 */
/* -------------------------------------------------------------------------- */

function PortraitPlaceholder() {
 return (
  <div className="arch-grid flex h-full w-full items-center justify-center bg-surface text-center">
   <span className="px-1 text-xs font-medium text-ink-muted">No photo yet</span>
  </div>
 );
}

function LeaderEditor({ leader, onClose, onSaved, onUpdated, onDeleted }: {
 leader: Leader | null;
 onClose: () => void;
 onSaved: (item: Leader) => void;
 onUpdated: (item: Leader) => void;
 onDeleted: (id: string) => void;
}) {
 const { toast } = useToast();
 const [name, setName] = useState(leader?.name ?? "");
 const [group, setGroup] = useState(leader?.group ?? "");
 const [roleTitle, setRoleTitle] = useState(leader?.roleTitle ?? "");
 const [wing, setWing] = useState(leader?.wing ?? "");
 const [department, setDepartment] = useState(leader?.department ?? "");
 const [batchLabel, setBatchLabel] = useState(leader?.batchLabel ?? "");
 const [tenureLabel, setTenureLabel] = useState(leader?.tenureLabel ?? "");
 const [bio, setBio] = useState(leader?.bio ?? "");
 const [shortQuote, setShortQuote] = useState(leader?.shortQuote ?? "");
 const [showOnHome, setShowOnHome] = useState(leader?.showOnHome ?? true);
 const [linkedinUrl, setLinkedinUrl] = useState(leader?.linkedinUrl ?? "");
 const [email, setEmail] = useState(leader?.email ?? "");
 const [isActive, setIsActive] = useState(leader?.isActive ?? true);
 const [photoAlt, setPhotoAlt] = useState(leader?.photo?.altText ?? "");
 const [cardAlt, setCardAlt] = useState(leader?.cardImage?.altText ?? "");
 const [dirty, setDirty] = useState(false);
 const [saving, setSaving] = useState(false);
 const [deleteOpen, setDeleteOpen] = useState(false);
 const [deleting, setDeleting] = useState(false);
 useUnsavedChanges(dirty && !saving);

 async function save(event: FormEvent) {
  event.preventDefault();
  if (!name.trim() || !roleTitle.trim()) {
   toast("Full Name and Position Title are required.", "error");
   return;
  }
  setSaving(true);
  try {
   const payload = { name: name.trim(), group: group.trim(), roleTitle: roleTitle.trim(), wing: wing.trim(), department: department.trim(), batchLabel: batchLabel.trim(), tenureLabel: tenureLabel.trim(), bio: bio.trim(), shortQuote: shortQuote.trim(), showOnHome, linkedinUrl: linkedinUrl.trim(), email: email.trim(), isActive };
   if (leader) {
    const response = await api.patch<{ item: Leader }>(`/admin/leadership/${leader.id}`, payload);
    onUpdated(response.item);
    toast("Club leader saved.", "success");
   } else {
    const response = await api.post<{ item: Leader }>("/admin/leadership", payload);
    onSaved(response.item);
    toast("Created. You can now upload a profile photo or ready-made card image below.", "success");
   }
   setDirty(false);
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSaving(false);
  }
 }

 async function uploadPhoto(file: File, helpers: UploadHelpers) {
  if (!leader) return;
  const response = await uploadSingleImage<{ item: Leader }>(`/admin/leadership/${leader.id}/photo`, file, helpers, photoAlt);
  onUpdated(response.item);
  toast("Profile photo updated. The old photo was removed.", "success");
 }

 async function deletePhoto() {
  if (!leader) return;
  const response = await api.del<{ item: Leader }>(`/admin/leadership/${leader.id}/photo`);
  onUpdated(response.item);
  toast("Profile photo deleted.", "success");
 }

 async function uploadCardImage(file: File, helpers: UploadHelpers) {
  if (!leader) return;
  const response = await uploadSingleImage<{ item: Leader }>(`/admin/leadership/${leader.id}/card-image`, file, helpers, cardAlt);
  onUpdated(response.item);
  setCardAlt(response.item.cardImage?.altText ?? "");
  toast("Ready-made card image updated. The old card image was removed.", "success");
 }

 async function deleteCardImage() {
  if (!leader) return;
  const response = await api.del<{ item: Leader }>(`/admin/leadership/${leader.id}/card-image`);
  onUpdated(response.item);
  toast("Ready-made card image deleted.", "success");
 }

 async function deleteMember() {
  if (!leader) return;
  setDeleting(true);
  try {
   await api.del(`/admin/leadership/${leader.id}`);
   setDeleteOpen(false);
   onDeleted(leader.id);
   toast("Club leader deleted.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setDeleteOpen(false);
  } finally {
   setDeleting(false);
  }
 }

 return (
  <form onSubmit={save} noValidate className="space-y-5">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
     <button type="button" onClick={onClose} className="text-[13px] font-medium text-ink-secondary hover:text-ink">← Back to People Who Lead the Club</button>
     <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-ink">{leader ? `Edit: ${leader.name}` : "New Club Leader"}</h2>
    </div>
    <div className="flex items-center gap-3">
     {dirty ? <span className="text-xs text-claret">You have unsaved changes</span> : null}
     <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving..." : leader ? "Save Changes" : "Create & Continue"} <span aria-hidden>→</span></Button>
    </div>
   </div>

   <SectionCard title="Leader Details" description="Only Full Name and Position Title are required. Empty details simply stay hidden.">
    <div className="grid gap-4 sm:grid-cols-2">
     <TextField label="Full Name" value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} maxLength={160} placeholder="Example: Ayesha Rahman" required />
     <div className="space-y-1.5">
      <TextField
       type="text"
       label="Role in Club (optional)"
       value={group}
       onChange={(e) => { setGroup(e.target.value); setDirty(true); }}
       maxLength={80}
       list={LEADER_ROLE_DATALIST_ID}
       placeholder="Example: Executive Committee, Advisor, Founder, Sub-Committee"
       hint="Choose a suggestion or type any role in the club."
      />
      <datalist id={LEADER_ROLE_DATALIST_ID}>
       {LEADER_ROLE_SUGGESTIONS.map((suggestion) => (
        <option key={suggestion} value={suggestion} />
       ))}
      </datalist>
     </div>
     <TextField label="Position Title" value={roleTitle} onChange={(e) => { setRoleTitle(e.target.value); setDirty(true); }} maxLength={120} placeholder="Example: President / General Secretary / Advisor" required />
     <TextField label="Wing / Team (optional)" value={wing} onChange={(e) => { setWing(e.target.value); setDirty(true); }} maxLength={80} placeholder="Example: Public Relations Wing" />
     <TextField label="Department (optional)" value={department} onChange={(e) => { setDepartment(e.target.value); setDirty(true); }} maxLength={80} placeholder="Example: Yarn Engineering" />
     <TextField label="Batch (optional)" value={batchLabel} onChange={(e) => { setBatchLabel(e.target.value); setDirty(true); }} maxLength={80} placeholder="Example: Batch 12" />
     <TextField label="Years in Role (optional)" value={tenureLabel} onChange={(e) => { setTenureLabel(e.target.value); setDirty(true); }} maxLength={80} placeholder="Example: 2026–27" />
     <TextField label="LinkedIn Profile Link (optional)" value={linkedinUrl} onChange={(e) => { setLinkedinUrl(e.target.value); setDirty(true); }} maxLength={600} placeholder="https://linkedin.com/in/..." />
     <TextField label="Email Address (optional)" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setDirty(true); }} maxLength={254} placeholder="name@example.com" />
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
     <TextAreaField className="sm:col-span-2" label="Short Intro / Message (optional)" rows={2} value={shortQuote} onChange={(e) => { setShortQuote(e.target.value); setDirty(true); }} maxLength={220} placeholder="A short message or intro for the homepage card." hint="Shown on the homepage card. Keep it short (up to 220 characters)." />
     <SelectField label="Show on Homepage" value={showOnHome ? "on" : "off"} onChange={(e) => { setShowOnHome(e.target.value === "on"); setDirty(true); }} hint="On shows this person in the homepage showcase.">
      <option value="on">On</option>
      <option value="off">Off</option>
     </SelectField>
    </div>
    <TextAreaField label="Full Bio (optional)" rows={3} value={bio} onChange={(e) => { setBio(e.target.value); setDirty(true); }} maxLength={4000} placeholder="A few lines about their experience and role in the club." />
    <CheckboxField label="Show on Website" hint="Uncheck to hide this person from the public leaders page and homepage showcase." checked={isActive} onChange={(e) => { setIsActive(e.target.checked); setDirty(true); }} />
   </SectionCard>

   <SectionCard title="Profile Photo (Optional)" description="Upload a clear, vertical photo (4:5). It will appear as a tall portrait on the website.">
    {leader ? (
     <ImageUploader
      previewUrl={leader.photo?.urls.portrait ?? null}
      previewAlt={leader.photo?.altText || leader.name}
      altText={photoAlt}
      onAltTextChange={setPhotoAlt}
      altTextLabel="Describe the Photo"
      uploadLabel="Choose Profile Photo"
      replaceLabel="Replace Photo"
      deleteLabel="Delete Photo"
      onUpload={async (files, helpers) => { const [file] = files; if (file) await uploadPhoto(file, helpers); }}
      onReplace={uploadPhoto}
      onDelete={deletePhoto}
     />
    ) : (
     <div className="border border-dashed border-line-strong bg-canvas-alt px-4 py-6 text-center">
      <p className="text-sm font-medium text-ink">Save this leader once to add a photo</p>
      <p className="mt-1 text-xs leading-5 text-ink-muted">Click <strong>Create &amp; Continue</strong> above. The profile photo upload box will then appear right here.</p>
     </div>
    )}
   </SectionCard>

   <SectionCard title="Ready-Made Card Image (Optional)" description="If you already designed a profile card (for example in Canva), upload it here instead of or alongside the portrait photo.">
    {leader ? (
     <ImageUploader
      previewUrl={leader.cardImage?.urls.card ?? null}
      previewAlt={leader.cardImage?.altText || leader.name}
      altText={cardAlt}
      onAltTextChange={setCardAlt}
      altTextLabel="Describe the Card Image"
      uploadLabel="Choose Card Image"
      replaceLabel="Replace Card Image"
      deleteLabel="Delete Card Image"
      onUpload={async (files, helpers) => { const [file] = files; if (file) await uploadCardImage(file, helpers); }}
      onReplace={uploadCardImage}
      onDelete={deleteCardImage}
     />
    ) : (
     <div className="border border-dashed border-line-strong bg-canvas-alt px-4 py-6 text-center">
      <p className="text-sm font-medium text-ink">Save this leader once to add a card image</p>
      <p className="mt-1 text-xs leading-5 text-ink-muted">Click <strong>Create &amp; Continue</strong> above. The card image upload box will then appear right here.</p>
     </div>
    )}
   </SectionCard>

   <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
    <div className="flex flex-wrap items-center gap-2">
     <Button variant="secondary" onClick={onClose}>← Back to People Who Lead the Club</Button>
     {leader ? <Button variant="danger" disabled={deleting} onClick={() => setDeleteOpen(true)}>Delete Leader</Button> : null}
    </div>
    <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving..." : leader ? "Save Changes" : "Create & Continue"} <span aria-hidden>→</span></Button>
   </div>
   {leader ? <ConfirmDialog open={deleteOpen} title="Delete this club leader?" message={`"${leader.name}", their profile photo, and their ready-made card image will be permanently deleted. This can't be undone.`} confirmLabel="Delete Leader" busy={deleting} onCancel={() => { if (!deleting) setDeleteOpen(false); }} onConfirm={() => void deleteMember()} /> : null}
  </form>
 );
}

export function LeadershipPanel() {
 const { toast } = useToast();
 const [items, setItems] = useState<Leader[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [creating, setCreating] = useState(false);
 const [editingId, setEditingId] = useState<string | null>(null);
 const [deleteTarget, setDeleteTarget] = useState<Leader | null>(null);
 const [deleting, setDeleting] = useState(false);

 const fetchLeaders = useCallback(async () => {
  try {
   const response = await api.get<{ items: Leader[] }>("/admin/leadership");
   return { items: response.items, error: null as string | null };
  } catch (cause) {
   return { items: [] as Leader[], error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await fetchLeaders();
   if (!active) return;
   if (result.error) setError(result.error); else setItems(result.items);
   setLoading(false);
  })();
  return () => { active = false; };
 }, [fetchLeaders]);

 const reorder = useReorder<Leader>({
  items, setItems, getId: (item) => item.id,
  persist: async (orderedIds) => {
   const response = await api.patch<{ items: Leader[] }>("/admin/leadership/reorder", { orderedIds });
   setItems(response.items);
  },
  onError: (message) => { if (message) toast(message, "error"); },
 });

 function replaceItem(updated: Leader) {
  setItems((previous) => previous.map((entry) => (entry.id === updated.id ? updated : entry)));
 }

 async function confirmDelete() {
  if (!deleteTarget) return;
  setDeleting(true);
  try {
   await api.del(`/admin/leadership/${deleteTarget.id}`);
   setItems((previous) => previous.filter((entry) => entry.id !== deleteTarget.id));
   toast("Club leader deleted.", "success");
   setDeleteTarget(null);
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setDeleteTarget(null);
  } finally {
   setDeleting(false);
  }
 }

 async function quickToggleActive(item: Leader) {
  try {
   const response = await api.patch<{ item: Leader }>(`/admin/leadership/${item.id}`, { isActive: !item.isActive });
   replaceItem(response.item);
   toast(response.item.isActive ? "Now shown on the website." : "Hidden from the website.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  }
 }

 if (creating) return <LeaderEditor key="new-leader" leader={null} onClose={() => setCreating(false)} onSaved={(item) => { setItems((p) => [...p, item]); setCreating(false); setEditingId(item.id); }} onUpdated={replaceItem} onDeleted={() => undefined} />;
 if (editingId) {
  const current = items.find((item) => item.id === editingId);
  if (current) return <LeaderEditor key={current.id} leader={current} onClose={() => setEditingId(null)} onSaved={replaceItem} onUpdated={replaceItem} onDeleted={(id) => { setItems((p) => p.filter((entry) => entry.id !== id)); setEditingId(null); }} />;
 }

 return (
  <div className="space-y-5">
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">People Who Lead the Club</h2>
     <p className="mt-1 max-w-[70ch] text-[13px] leading-6 text-ink-secondary">
      Add advisors, committee members, founders, or any other role in the club.
      Only Full Name and Position Title are required. Photos show as tall
      portraits; a &ldquo;No photo yet&rdquo; frame appears until you upload
      one. You can also upload a ready-made card image and choose whether each
      person appears on the homepage. Use <strong>Move Up</strong> / <strong>Move Down</strong> to change the order.
     </p>
    </div>
    <Button variant="primary" onClick={() => setCreating(true)}>+ Add Club Leader</Button>
   </div>
   {error ? <Notice tone="error">{error}</Notice> : null}
   {loading ? <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((index) => <div key={index} className="h-24 animate-pulse border border-hairline bg-surface/60" />)}</div>
    : items.length === 0 ? <div className="arch-grid border border-hairline px-6 py-14 text-center"><p className={MICRO_LABEL}>No club leaders yet</p><p className="mx-auto mt-2 max-w-[44ch] text-sm text-ink-secondary">Add real advisors, committee members, founders, or club team members. Please don&apos;t use placeholder names.</p></div>
    : (
     <ul className="space-y-3">
      {items.map((item, index) => (
       <li key={item.id} {...reorder.handleProps(index)} className={cn("border border-hairline bg-canvas p-4", reorder.dragIndex === index && "opacity-50", reorder.overIndex === index && reorder.dragIndex !== null && "ring-2 ring-accent")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
         <div className="flex min-w-0 items-start gap-4">
          <DragGrip />
          <div className="relative h-24 w-auto aspect-[4/5] shrink-0 overflow-hidden border border-hairline bg-surface">
           {item.cardImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.cardImage.urls.thumb} alt={item.cardImage.altText || item.name} className="h-full w-full object-contain p-1" draggable={false} />
           ) : item.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.photo.urls.portrait} alt={item.photo.altText || item.name} className="h-full w-full object-cover" draggable={false} />
           ) : <PortraitPlaceholder />}
          </div>
          <div className="min-w-0">
           <div className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
            <span className="font-medium text-navy">{leaderGroupLabel(item.group) || LEADER_GROUP_FALLBACK_HEADING}</span>
            {!item.isActive ? <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted">Hidden</span> : null}
            {!item.showOnHome ? <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted">Not on homepage</span> : null}
           </div>
           <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.01em] text-ink">{item.name}</h3>
           <p className="mt-0.5 text-[13px] text-ink-secondary">{[item.roleTitle, item.wing, item.department, item.batchLabel].filter(Boolean).join(" — ") || "No position details yet"}</p>
           {item.tenureLabel ? <p className="mt-0.5 text-xs text-ink-muted">Years in role: {item.tenureLabel}</p> : null}
          </div>
         </div>
         <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" disabled={reorder.busy} onClick={() => void quickToggleActive(item)}>{item.isActive ? "Hide from Website" : "Show on Website"}</Button>
          <Button variant="secondary" size="sm" disabled={reorder.busy} onClick={() => setEditingId(item.id)}>Edit</Button>
          <Button variant="danger" size="sm" disabled={reorder.busy} onClick={() => setDeleteTarget(item)}>Delete</Button>
          <MoveButtons index={index} total={items.length} busy={reorder.busy} onMove={reorder.move} label={item.name} />
         </div>
        </div>
       </li>
      ))}
     </ul>
    )}
   <ConfirmDialog open={deleteTarget !== null} title="Delete this club leader?" message={`"${deleteTarget?.name ?? ""}", their profile photo, and their ready-made card image will be permanently deleted. This can't be undone.`} confirmLabel="Delete Leader" busy={deleting} onCancel={() => { if (!deleting) setDeleteTarget(null); }} onConfirm={() => void confirmDelete()} />
  </div>
 );
}

/* -------------------------------------------------------------------------- */
/*              Blog & Announcements              */
/* -------------------------------------------------------------------------- */

function BlogEditor({ post, onClose, onSaved, onUpdated, onDeleted }: {
 post: AdminBlogPost | null;
 onClose: () => void;
 onSaved: (item: AdminBlogPost) => void;
 onUpdated: (item: AdminBlogPost) => void;
 onDeleted: (id: string) => void;
}) {
 const { toast } = useToast();
 const [title, setTitle] = useState(post?.title ?? "");
 const [slug, setSlug] = useState(post?.slug ?? "");
 const [category, setCategory] = useState(post?.category ?? "CAREER_TIPS");
 const [status, setStatus] = useState(post?.status ?? "DRAFT");
 const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
 const [contentMarkdown, setContentMarkdown] = useState(post?.contentMarkdown ?? "");
 const [authorName, setAuthorName] = useState(post?.authorName ?? "");
 const [authorRole, setAuthorRole] = useState(post?.authorRole ?? "");
 const [publishedAt, setPublishedAt] = useState(toDhakaInputValue(post?.publishedAt));
 const [coverAlt, setCoverAlt] = useState(post?.coverImage?.altText ?? "");
 const [dirty, setDirty] = useState(false);
 const [saving, setSaving] = useState(false);
 const [deleteOpen, setDeleteOpen] = useState(false);
 const [deleting, setDeleting] = useState(false);
 useUnsavedChanges(dirty && !saving);

 async function save(event: FormEvent) {
  event.preventDefault();
  setSaving(true);
  try {
   const payload = {
    title: title.trim(), ...(slug.trim() ? { slug: slug.trim().toLowerCase() } : {}), category, status, excerpt: excerpt.trim(),
    contentMarkdown, authorName: authorName.trim(), authorRole: authorRole.trim(),
    publishedAt: publishedAt ? dhakaInputToIso(publishedAt) : null,
   };
   if (post) {
    const response = await api.patch<{ item: AdminBlogPost }>(`/admin/blog/${post.id}`, payload);
    onUpdated(response.item);
    toast("News post saved.", "success");
   } else {
    const response = await api.post<{ item: AdminBlogPost }>("/admin/blog", payload);
    onSaved(response.item);
    toast("Created. You can now add a cover photo below.", "success");
   }
   setDirty(false);
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSaving(false);
  }
 }

 async function uploadCover(file: File, helpers: UploadHelpers) {
  if (!post) return;
  const response = await uploadSingleImage<{ item: AdminBlogPost }>(`/admin/blog/${post.id}/cover`, file, helpers, coverAlt);
  onUpdated(response.item);
  setCoverAlt(response.item.coverImage?.altText ?? "");
  toast("Cover photo updated. The old cover photo was removed.", "success");
 }

 async function deleteCover() {
  if (!post) return;
  const response = await api.del<{ item: AdminBlogPost }>(`/admin/blog/${post.id}/cover`);
  onUpdated(response.item);
  toast("Cover photo deleted.", "success");
 }

 async function deletePost() {
  if (!post) return;
  setDeleting(true);
  try {
   await api.del(`/admin/blog/${post.id}`);
   setDeleteOpen(false);
   onDeleted(post.id);
   toast("News post deleted.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setDeleteOpen(false);
  } finally {
   setDeleting(false);
  }
 }

 return (
  <form onSubmit={save} noValidate className="space-y-5">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
     <button type="button" onClick={onClose} className="text-[13px] font-medium text-ink-secondary hover:text-ink">← Back to News &amp; Notices</button>
     <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-ink">{post ? `Edit: ${post.title}` : "New News Post"}</h2>
    </div>
    <div className="flex items-center gap-3">
     {dirty ? <span className="text-xs text-claret">You have unsaved changes</span> : null}
     <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving..." : post ? "Save Changes" : "Create & Continue"} <span aria-hidden>→</span></Button>
    </div>
   </div>
   <SectionCard title="Post Details" description="Write the news post here. Simple formatting like **bold** and - bullet lists works; unsafe code is cleaned automatically.">
    <div className="grid gap-4 sm:grid-cols-2">
     <TextField className="sm:col-span-2" label="Post Title" value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} maxLength={200} placeholder="Example: 5 Tips to Prepare for Your First Interview" required />
     <TextField label="Page Web Link (optional)" value={slug} onChange={(e) => { setSlug(e.target.value); setDirty(true); }} maxLength={100} placeholder="Leave blank to create it automatically" hint="Created automatically from the title." />
     <SelectField label="Category" value={category} onChange={(e) => { setCategory(e.target.value as AdminBlogPost["category"]); setDirty(true); }}>
      {(["CAREER_TIPS", "EVENT_RECAP", "RESEARCH", "NOTICE"] as const).map((value) => <option key={value} value={value}>{BLOG_CATEGORY_LABEL[value]}</option>)}
     </SelectField>
     <SelectField label="Status" value={status} onChange={(e) => { setStatus(e.target.value as AdminBlogPost["status"]); setDirty(true); }}>
      <option value="DRAFT">Draft (not shown on website)</option>
      <option value="PUBLISHED">Published</option>
     </SelectField>
     <TextField label="Publish Date & Time (optional)" type="datetime-local" value={publishedAt} onChange={(e) => { setPublishedAt(e.target.value); setDirty(true); }} hint="Bangladesh time (Dhaka). If left blank, the current time is used when published." />
     <TextField label="Author Name" value={authorName} onChange={(e) => { setAuthorName(e.target.value); setDirty(true); }} maxLength={120} placeholder="Example: Ayesha Rahman" />
     <TextField label="Author Role (optional)" value={authorRole} onChange={(e) => { setAuthorRole(e.target.value); setDirty(true); }} maxLength={120} placeholder="Example: General Secretary" />
    </div>
    <TextAreaField label="Short Summary" rows={2} value={excerpt} onChange={(e) => { setExcerpt(e.target.value); setDirty(true); }} maxLength={600} placeholder="One or two lines shown on the news list." hint="Shown on the news card." />
    <TextAreaField label="Full Post" rows={10} value={contentMarkdown} onChange={(e) => { setContentMarkdown(e.target.value); setDirty(true); }} placeholder="Write the full news post here. Simple formatting such as ## headings, **bold**, and - bullet lists works." hint="Shown on the post page." />
   </SectionCard>
   <SectionCard title="Cover Photo" description="Shown at the top of the post and on news cards.">
    {post ? (
     <ImageUploader
      previewUrl={post.coverImage?.urls.card ?? null}
      previewAlt={post.coverImage?.altText || post.title}
      altText={coverAlt}
      onAltTextChange={setCoverAlt}
      altTextLabel="Describe the Cover Photo"
      uploadLabel="Choose Cover Photo"
      replaceLabel="Replace Photo"
      deleteLabel="Delete Photo"
      onUpload={async (files, helpers) => { const [file] = files; if (file) await uploadCover(file, helpers); }}
      onReplace={uploadCover}
      onDelete={deleteCover}
     />
    ) : (
     <div className="border border-dashed border-line-strong bg-canvas-alt px-4 py-6 text-center">
      <p className="text-sm font-medium text-ink">Save this post once to add a cover photo</p>
      <p className="mt-1 text-xs leading-5 text-ink-muted">Click <strong>Create &amp; Continue</strong> above. The cover photo upload box will then appear right here.</p>
     </div>
    )}
   </SectionCard>
   <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
    <div className="flex gap-2">
     <Button variant="secondary" onClick={onClose}>← Back to News &amp; Notices</Button>
     {post ? <Button variant="danger" disabled={deleting} onClick={() => setDeleteOpen(true)}>Delete Post</Button> : null}
    </div>
    <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving..." : post ? "Save Changes" : "Create & Continue"} <span aria-hidden>→</span></Button>
   </div>
   {post ? <ConfirmDialog open={deleteOpen} title="Delete this news post?" message={`"${post.title}" and its cover photo will be permanently deleted. This can't be undone.`} confirmLabel="Delete Post" busy={deleting} onCancel={() => { if (!deleting) setDeleteOpen(false); }} onConfirm={() => void deletePost()} /> : null}
  </form>
 );
}

export function BlogNoticesPanel() {
 const { toast } = useToast();
 const [view, setView] = useState<"blog" | "announcements">("blog");
 const [posts, setPosts] = useState<AdminBlogPost[]>([]);
 const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
 const [cohorts, setCohorts] = useState<AdminCohort[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [blogCreating, setBlogCreating] = useState(false);
 const [blogEditingId, setBlogEditingId] = useState<string | null>(null);
 const [blogDeleteTarget, setBlogDeleteTarget] = useState<AdminBlogPost | null>(null);
 const [blogDeleting, setBlogDeleting] = useState(false);
 // Announcement editor
 const [annEditingId, setAnnEditingId] = useState<string | "new" | null>(null);
 const [annTitle, setAnnTitle] = useState("");
 const [annBody, setAnnBody] = useState("");
 const [annScope, setAnnScope] = useState<AdminAnnouncement["scope"]>("PUBLIC");
 const [annCohortId, setAnnCohortId] = useState("");
 const [annPriority, setAnnPriority] = useState<AdminAnnouncement["priority"]>("NORMAL");
 const [annExpires, setAnnExpires] = useState("");
 const [annSaving, setAnnSaving] = useState(false);
 const [annDeleteTarget, setAnnDeleteTarget] = useState<AdminAnnouncement | null>(null);
 const [annDeleting, setAnnDeleting] = useState(false);

 const fetchAll = useCallback(async () => {
  try {
   const [blogResponse, annResponse, cohortResponse] = await Promise.all([
    api.get<{ items: AdminBlogPost[] }>("/admin/blog"),
    api.get<{ items: AdminAnnouncement[] }>("/admin/announcements"),
    api.get<{ items: AdminCohort[] }>("/admin/cohorts"),
   ]);
   return { posts: blogResponse.items, announcements: annResponse.items, cohorts: cohortResponse.items, error: null as string | null };
  } catch (cause) {
   return { posts: [] as AdminBlogPost[], announcements: [] as AdminAnnouncement[], cohorts: [] as AdminCohort[], error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await fetchAll();
   if (!active) return;
   if (result.error) setError(result.error);
   else { setPosts(result.posts); setAnnouncements(result.announcements); setCohorts(result.cohorts); }
   setLoading(false);
  })();
  return () => { active = false; };
 }, [fetchAll]);

 async function deleteBlogPost() {
  if (!blogDeleteTarget) return;
  setBlogDeleting(true);
  try {
   await api.del(`/admin/blog/${blogDeleteTarget.id}`);
   setPosts((previous) => previous.filter((post) => post.id !== blogDeleteTarget.id));
   toast("News post deleted.", "success");
   setBlogDeleteTarget(null);
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setBlogDeleteTarget(null);
  } finally {
   setBlogDeleting(false);
  }
 }

 function openAnnouncementEditor(item: AdminAnnouncement | null) {
  setAnnEditingId(item ? item.id : "new");
  setAnnTitle(item?.title ?? "");
  setAnnBody(item?.body ?? "");
  setAnnScope(item?.scope ?? "PUBLIC");
  setAnnCohortId(item?.cohortId ?? "");
  setAnnPriority(item?.priority ?? "NORMAL");
  setAnnExpires(toDhakaInputValue(item?.expiresAt));
 }

 async function saveAnnouncement(event: FormEvent) {
  event.preventDefault();
  if (annSaving) return;
  setAnnSaving(true);
  try {
   const payload = {
    title: annTitle.trim(), body: annBody.trim(), scope: annScope,
    cohortId: annScope === "COHORT" ? annCohortId || null : null,
    priority: annPriority, expiresAt: annExpires ? dhakaInputToIso(annExpires) : null,
   };
   if (annEditingId === "new") {
    const response = await api.post<{ item: AdminAnnouncement }>("/admin/announcements", payload);
    setAnnouncements((previous) => [response.item, ...previous]);
    toast("Notice posted. Students will see it on the website.", "success");
   } else if (annEditingId) {
    const response = await api.patch<{ item: AdminAnnouncement }>(`/admin/announcements/${annEditingId}`, payload);
    setAnnouncements((previous) => previous.map((entry) => (entry.id === response.item.id ? response.item : entry)));
    toast("Notice saved.", "success");
   }
   setAnnEditingId(null);
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setAnnSaving(false);
  }
 }

 async function deleteAnnouncement() {
  if (!annDeleteTarget) return;
  setAnnDeleting(true);
  try {
   await api.del(`/admin/announcements/${annDeleteTarget.id}`);
   setAnnouncements((previous) => previous.filter((entry) => entry.id !== annDeleteTarget.id));
   toast("Notice deleted.", "success");
   setAnnDeleteTarget(null);
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setAnnDeleteTarget(null);
  } finally {
   setAnnDeleting(false);
  }
 }

 if (blogCreating) return <BlogEditor key="new-post" post={null} onClose={() => setBlogCreating(false)} onSaved={(item) => { setPosts((p) => [item, ...p]); setBlogCreating(false); setBlogEditingId(item.id); }} onUpdated={(item) => setPosts((p) => p.map((entry) => (entry.id === item.id ? item : entry)))} onDeleted={() => undefined} />;
 if (blogEditingId) {
  const current = posts.find((post) => post.id === blogEditingId);
  if (current) return <BlogEditor key={current.id} post={current} onClose={() => setBlogEditingId(null)} onSaved={(item) => setPosts((p) => p.map((entry) => (entry.id === item.id ? item : entry)))} onUpdated={(item) => setPosts((p) => p.map((entry) => (entry.id === item.id ? item : entry)))} onDeleted={(id) => { setPosts((p) => p.filter((entry) => entry.id !== id)); setBlogEditingId(null); }} />;
 }

 return (
  <div className="space-y-5">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div role="group" aria-label="News or club notices" className="inline-flex overflow-hidden rounded-lg border border-hairline">
     {(["blog", "announcements"] as const).map((key) => (
      <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={cn("px-4 py-2 text-[13px] font-semibold transition-colors", view === key ? "bg-navy text-canvas" : "bg-canvas text-ink-secondary hover:text-navy")}>
       {key === "blog" ? "News Posts" : "Club Notices"}
      </button>
     ))}
    </div>
    {view === "blog" ? <Button variant="primary" onClick={() => setBlogCreating(true)}>+ Add News Post</Button> : <Button variant="primary" onClick={() => openAnnouncementEditor(null)}>+ Add Club Notice</Button>}
   </div>

   {error ? <Notice tone="error">{error}</Notice> : null}

   {view === "blog" ? (
    loading ? <div className="space-y-3" aria-busy="true">{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse border border-hairline bg-surface/60" />)}</div>
    : posts.length === 0 ? <div className="arch-grid border border-hairline px-6 py-14 text-center"><p className={MICRO_LABEL}>No news posts yet</p><p className="mx-auto mt-2 max-w-[48ch] text-sm leading-6 text-ink-secondary">Click <strong>+ Add News Post</strong> to write your first one. Drafts stay hidden from the website until you change the status to Published.</p></div>
    : (
     <ul className="space-y-3">
      {posts.map((post) => (
       <li key={post.id} className="border border-hairline bg-canvas p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
         <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
           <span className={post.status === "PUBLISHED" ? "rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800" : "rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary"}>{BLOG_STATUS_LABEL[post.status]}</span>
           <span className="font-medium text-navy">{BLOG_CATEGORY_LABEL[post.category]}</span>
           {post.publishedAt ? <span className="text-ink-muted">{formatDhakaDateTime(post.publishedAt)}</span> : null}
          </div>
          <h3 className="mt-1.5 font-display text-lg font-semibold tracking-[-0.01em] text-ink">{post.title}</h3>
          <p className="mt-0.5 text-xs text-ink-muted">Web link: /blog/{post.slug}{post.authorName ? ` — By ${post.authorName}` : ""}</p>
          {post.excerpt ? <p className="mt-1.5 line-clamp-2 max-w-[75ch] text-[13px] leading-6 text-ink-secondary">{post.excerpt}</p> : null}
         </div>
         <div className="flex shrink-0 items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setBlogEditingId(post.id)}>Edit</Button>
          <Button variant="danger" size="sm" onClick={() => setBlogDeleteTarget(post)}>Delete</Button>
         </div>
        </div>
       </li>
      ))}
     </ul>
    )
   ) : (
    <>
     {annEditingId ? (
      <form onSubmit={saveAnnouncement} className="space-y-4 border border-hairline bg-canvas p-5">
       <h3 className="font-display text-lg font-semibold text-ink">{annEditingId === "new" ? "New Club Notice" : "Edit Club Notice"}</h3>
       <TextField label="Notice Title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} maxLength={200} placeholder="Example: No classes this Saturday" required />
       <TextAreaField label="Notice Message" rows={3} value={annBody} onChange={(e) => setAnnBody(e.target.value)} maxLength={5000} placeholder="Write the full notice here." required />
       <div className="grid gap-4 sm:grid-cols-3">
        <SelectField label="Who Can See It?" value={annScope} onChange={(e) => setAnnScope(e.target.value as AdminAnnouncement["scope"])}>
         <option value="PUBLIC">Everyone</option>
         <option value="ALL_STUDENTS">All students</option>
         <option value="COHORT">One batch</option>
        </SelectField>
        {annScope === "COHORT" ? (
         <SelectField label="Batch" value={annCohortId} onChange={(e) => setAnnCohortId(e.target.value)}>
          <option value="">Choose a batch…</option>
          {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{DEPARTMENT_LABEL[cohort.department]} — {cohort.batchLabel}</option>)}
         </SelectField>
        ) : null}
        <SelectField label="Urgency" value={annPriority} onChange={(e) => setAnnPriority(e.target.value as AdminAnnouncement["priority"])} hint="Urgent notices show first.">
         <option value="NORMAL">Normal</option>
         <option value="URGENT">Urgent</option>
        </SelectField>
        <TextField label="Remove After (optional)" type="datetime-local" value={annExpires} onChange={(e) => setAnnExpires(e.target.value)} hint="Bangladesh time (Dhaka). Leave blank to keep it until you delete it." />
       </div>
       <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={annSaving}>{annSaving ? "Saving..." : annEditingId === "new" ? "Post Notice" : "Save Changes"}</Button>
        <Button variant="ghost" onClick={() => setAnnEditingId(null)}>Cancel</Button>
       </div>
      </form>
     ) : null}

     {loadErrorOrEmpty(loading, announcements.length)}
     {announcements.length > 0 ? (
      <ul className="space-y-3">
       {announcements.map((item) => (
        <li key={item.id} className="border border-hairline bg-canvas p-4">
         <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
           <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className={item.priority === "URGENT" ? "rounded-md bg-claret/10 px-2 py-0.5 text-[11px] font-medium text-claret" : "rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary"}>{item.priority === "URGENT" ? "Urgent" : "Normal"}</span>
            <span className="font-medium text-navy">{ANNOUNCEMENT_SCOPE_LABEL[item.scope]}</span>
            {item.expiresAt ? <span className="text-ink-muted">Removes {formatDhakaDateTime(item.expiresAt)}</span> : null}
           </div>
           <h3 className="mt-1.5 font-display text-lg font-semibold text-ink">{item.title}</h3>
           <p className="mt-1 max-w-[75ch] whitespace-pre-line text-[13px] leading-6 text-ink-secondary">{item.body}</p>
          </div>
          <div className="flex shrink-0 gap-2">
           <Button variant="secondary" size="sm" onClick={() => openAnnouncementEditor(item)}>Edit</Button>
           <Button variant="danger" size="sm" onClick={() => setAnnDeleteTarget(item)}>Delete</Button>
          </div>
         </div>
        </li>
       ))}
      </ul>
     ) : null}
    </>
   )}

   <ConfirmDialog open={blogDeleteTarget !== null} title="Delete this news post?" message={`"${blogDeleteTarget?.title ?? ""}" and its cover photo will be permanently deleted. This can't be undone.`} confirmLabel="Delete Post" busy={blogDeleting} onCancel={() => { if (!blogDeleting) setBlogDeleteTarget(null); }} onConfirm={() => void deleteBlogPost()} />
   <ConfirmDialog open={annDeleteTarget !== null} title="Delete this club notice?" message={`"${annDeleteTarget?.title ?? ""}" will be removed from students' notices. This can't be undone.`} confirmLabel="Delete Notice" busy={annDeleting} onCancel={() => { if (!annDeleting) setAnnDeleteTarget(null); }} onConfirm={() => void deleteAnnouncement()} />
  </div>
 );
}

function loadErrorOrEmpty(loading: boolean, count: number) {
 if (loading) return <div className="h-24 animate-pulse border border-hairline bg-surface/60" aria-busy="true" />;
 if (count === 0) return (
  <div className="arch-grid border border-hairline px-6 py-10 text-center">
   <p className={MICRO_LABEL}>No club notices yet</p>
   <p className="mx-auto mt-2 max-w-[48ch] text-sm leading-6 text-ink-secondary">Click <strong>+ Add Club Notice</strong> to post an update for students.</p>
  </div>
 );
 return null;
}

/* -------------------------------------------------------------------------- */
/*                 Partners                 */
/* -------------------------------------------------------------------------- */

export function PartnersPanel() {
 const { toast } = useToast();
 const [items, setItems] = useState<AdminPartner[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [editing, setEditing] = useState<AdminPartner | "new" | null>(null);
 const [name, setName] = useState("");
 const [type, setType] = useState<PartnerType>("CLUB");
 const [websiteUrl, setWebsiteUrl] = useState("");
 const [description, setDescription] = useState("");
 const [isActive, setIsActive] = useState(true);
 const [saving, setSaving] = useState(false);
 const [deleteTarget, setDeleteTarget] = useState<AdminPartner | null>(null);
 const [deleting, setDeleting] = useState(false);

 const fetchPartners = useCallback(async () => {
  try {
   const response = await api.get<{ items: AdminPartner[] }>("/admin/partners");
   return { items: response.items, error: null as string | null };
  } catch (cause) {
   return { items: [] as AdminPartner[], error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await fetchPartners();
   if (!active) return;
   if (result.error) setError(result.error); else setItems(result.items);
   setLoading(false);
  })();
  return () => { active = false; };
 }, [fetchPartners]);

 const reorder = useReorder<AdminPartner>({
  items, setItems, getId: (item) => item.id,
  persist: async (orderedIds) => {
   const response = await api.patch<{ items: AdminPartner[] }>("/admin/partners/reorder", { orderedIds });
   setItems(response.items);
  },
  onError: (message) => { if (message) toast(message, "error"); },
 });

 function openEditor(item: AdminPartner | null) {
  setEditing(item ?? "new");
  setName(item?.name ?? ""); setType(item?.type ?? "CLUB"); setWebsiteUrl(item?.websiteUrl ?? "");
  setDescription(item?.description ?? ""); setIsActive(item?.isActive ?? true);
 }

 async function save(event: FormEvent) {
  event.preventDefault();
  if (!editing || saving) return;
  setSaving(true);
  try {
   const payload = { name: name.trim(), type, websiteUrl: websiteUrl.trim(), description: description.trim(), isActive };
   if (editing === "new") {
    const response = await api.post<{ item: AdminPartner }>("/admin/partners", payload);
    setItems((previous) => [...previous, response.item]);
    setEditing(response.item);
    toast("Partner added. You can now upload a logo below.", "success");
   } else {
    const response = await api.patch<{ item: AdminPartner }>(`/admin/partners/${editing.id}`, payload);
    setItems((previous) => previous.map((entry) => (entry.id === response.item.id ? response.item : entry)));
    setEditing(response.item);
    toast("Partner saved.", "success");
   }
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSaving(false);
  }
 }

 async function uploadLogo(target: AdminPartner, file: File, helpers: UploadHelpers) {
  const response = await uploadSingleImage<{ item: AdminPartner }>(`/admin/partners/${target.id}/logo`, file, helpers);
  setItems((previous) => previous.map((entry) => (entry.id === response.item.id ? response.item : entry)));
  if (editing && editing !== "new" && editing.id === target.id) setEditing(response.item);
  toast("Logo updated. The old logo was removed.", "success");
 }

 async function deleteLogo(target: AdminPartner) {
  const response = await api.del<{ item: AdminPartner }>(`/admin/partners/${target.id}/logo`);
  setItems((previous) => previous.map((entry) => (entry.id === response.item.id ? response.item : entry)));
  if (editing && editing !== "new" && editing.id === target.id) setEditing(response.item);
  toast("Logo deleted.", "success");
 }

 async function confirmDelete() {
  if (!deleteTarget) return;
  setDeleting(true);
  try {
   await api.del(`/admin/partners/${deleteTarget.id}`);
   setItems((previous) => previous.filter((entry) => entry.id !== deleteTarget.id));
   if (editing && editing !== "new" && editing.id === deleteTarget.id) setEditing(null);
   toast("Partner deleted.", "success");
   setDeleteTarget(null);
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setDeleteTarget(null);
  } finally {
   setDeleting(false);
  }
 }

 return (
  <div className="space-y-5">
   <div className="flex flex-wrap items-start justify-between gap-3">
    <p className="max-w-[70ch] text-[13px] leading-6 text-ink-secondary">
     Add partner clubs, associations, corporate partners and MOUs. Logos
     are shown on the website. Use <strong>Move Up</strong> /{" "}
     <strong>Move Down</strong> to change the order.
    </p>
    <Button variant="primary" onClick={() => openEditor(null)}>+ Add Partner</Button>
   </div>

   {editing ? (
    <form onSubmit={save} className="space-y-4 border border-hairline bg-canvas p-5">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-display text-lg font-semibold text-ink">{editing === "new" ? "New Partner" : `Edit: ${editing.name}`}</h3>
      <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>Close</Button>
     </div>
     <div className="grid gap-4 sm:grid-cols-2">
      <TextField label="Partner Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={160} placeholder="Example: TEAM Group" required />
      <SelectField label="Partner Type" value={type} onChange={(e) => setType(e.target.value as PartnerType)}>
       {PARTNER_TYPES.map((value) => <option key={value} value={value}>{PARTNER_TYPE_LABEL[value]}</option>)}
      </SelectField>
      <TextField label="Website Link (optional)" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} maxLength={600} placeholder="https://..." />
      <div className="flex items-end pb-2">
       <CheckboxField label="Show on Website" hint="Uncheck to hide this partner from the public page." checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
      </div>
     </div>
     <TextAreaField label="Short Description (optional)" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} placeholder="One or two lines about this partner." />
     {editing !== "new" ? (
      <div className="border-t border-hairline pt-4">
       <ImageUploader
        label="Partner Logo"
        previewUrl={editing.logo?.urls.thumb ?? null}
        previewAlt={editing.logo?.altText || editing.name}
        uploadLabel="Choose Logo"
        replaceLabel="Replace Logo"
        deleteLabel="Delete Logo"
        onUpload={async (files, helpers) => { const [file] = files; if (file) await uploadLogo(editing, file, helpers); }}
        onReplace={(file, helpers) => uploadLogo(editing, file, helpers)}
        onDelete={() => deleteLogo(editing)}
       />
      </div>
     ) : (
      <div className="border border-dashed border-line-strong bg-canvas-alt px-4 py-5 text-center">
       <p className="text-sm font-medium text-ink">Save this partner once to add a logo</p>
       <p className="mt-1 text-xs leading-5 text-ink-muted">Click <strong>Save Partner</strong> below. The logo upload box will then appear right here.</p>
      </div>
     )}
     <div className="flex gap-2">
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving..." : "Save Partner"}</Button>
      <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
     </div>
    </form>
   ) : null}

   {error ? <Notice tone="error">{error}</Notice> : null}
   {loading ? <div className="space-y-3" aria-busy="true">{[0, 1].map((i) => <div key={i} className="h-20 animate-pulse border border-hairline bg-surface/60" />)}</div>
    : items.length === 0 ? <div className="arch-grid border border-hairline px-6 py-12 text-center"><p className={MICRO_LABEL}>No partners yet</p><p className="mx-auto mt-2 max-w-[46ch] text-sm leading-6 text-ink-secondary">Click <strong>+ Add Partner</strong> to add your first partner.</p></div>
    : (
     <ul className="space-y-3">
      {items.map((item, index) => (
       <li key={item.id} {...reorder.handleProps(index)} className={cn("border border-hairline bg-canvas p-4", reorder.dragIndex === index && "opacity-50", reorder.overIndex === index && reorder.dragIndex !== null && "ring-2 ring-accent")}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
         <div className="flex min-w-0 items-center gap-4">
          <DragGrip />
          <div className="relative flex h-14 w-28 shrink-0 items-center justify-center overflow-hidden border border-hairline bg-surface">
           {item.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.logo.urls.thumb} alt={item.logo.altText || item.name} className="max-h-full max-w-full object-contain" draggable={false} />
           ) : <span className="text-xs text-ink-muted">No logo yet</span>}
          </div>
          <div className="min-w-0">
           <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="font-medium text-navy">{PARTNER_TYPE_LABEL[item.type]}</span>
            {!item.isActive ? <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted">Hidden</span> : null}
           </div>
           <h3 className="mt-0.5 font-display text-lg font-semibold text-ink">{item.name}</h3>
           {item.description ? <p className="mt-0.5 line-clamp-1 max-w-[70ch] text-[13px] text-ink-secondary">{item.description}</p> : null}
          </div>
         </div>
         <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" disabled={reorder.busy} onClick={() => openEditor(item)}>Edit</Button>
          <Button variant="danger" size="sm" disabled={reorder.busy} onClick={() => setDeleteTarget(item)}>Delete</Button>
          <MoveButtons index={index} total={items.length} busy={reorder.busy} onMove={reorder.move} label={item.name} />
         </div>
        </div>
       </li>
      ))}
     </ul>
    )}
   <ConfirmDialog open={deleteTarget !== null} title="Delete this partner?" message={`"${deleteTarget?.name ?? ""}" and its logo will be permanently deleted. This can't be undone.`} confirmLabel="Delete Partner" busy={deleting} onCancel={() => { if (!deleting) setDeleteTarget(null); }} onConfirm={() => void confirmDelete()} />
  </div>
 );
}
