"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, INPUT_CLASS, MICRO_LABEL, Notice, SectionCard, SelectField, TextAreaField, TextField } from "../ui";
import { ConfirmDialog } from "../ConfirmDialog";
import { ImageUploader, type UploadHelpers } from "../ImageUploader";
import { useToast } from "../Toast";
import { useReorder, MoveButtons, DragGrip, type DragHandleProps } from "../useReorder";
import { cn } from "@/lib/cn";
import { api, errorMessage, uploadWithProgress } from "@/lib/api";
import { formatDhakaRange, toDhakaInputValue, dhakaInputToIso } from "@/lib/dhakaTime";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";
import type {
 AdminEvent,
 EventCategory,
 EventStatus,
 EventType,
 EventVisibility,
} from "@/types/admin";

const CATEGORIES: EventCategory[] = ["SEMINAR", "WORKSHOP", "COMPETITION", "CAMPUS_FUNCTION", "ORIENTATION", "INDUSTRIAL_TOUR"];
const STATUSES: EventStatus[] = ["DRAFT", "PENDING_ADMIN", "PUBLISHED", "ARCHIVED"];
const VISIBILITIES: EventVisibility[] = ["PUBLIC", "STUDENTS_ONLY"];

const CATEGORY_LABEL: Record<EventCategory, string> = {
 SEMINAR: "Seminar",
 WORKSHOP: "Workshop",
 COMPETITION: "Competition",
 CAMPUS_FUNCTION: "Campus Function",
 ORIENTATION: "Orientation",
 INDUSTRIAL_TOUR: "Industrial Tour",
};

const STATUS_LABEL: Record<EventStatus, string> = {
 DRAFT: "Draft",
 PENDING_ADMIN: "Waiting for Admin",
 PUBLISHED: "Published",
 ARCHIVED: "Archived",
};

const VISIBILITY_LABEL: Record<EventVisibility, string> = {
 PUBLIC: "Everyone",
 STUDENTS_ONLY: "Students only",
};

const SCHEDULE_LABEL: Record<AdminEvent["scheduleState"], string> = {
 upcoming: "Upcoming",
 ongoing: "Happening now",
 past: "Finished",
};

const STATUS_TONE: Record<EventStatus, string> = {
 DRAFT: "bg-surface text-ink-secondary",
 PENDING_ADMIN: "bg-amber-50 text-amber-800",
 PUBLISHED: "bg-emerald-50 text-emerald-800",
 ARCHIVED: "bg-surface text-ink-muted",
};

interface EventFormState {
 title: string; slug: string; type: EventType; category: EventCategory; status: EventStatus; visibility: EventVisibility;
 date: string; endDate: string; startTime: string; endTime: string; venue: string; registrationUrl: string; registrationDeadline: string;
 speakerName: string; speakerBio: string; collaboratorsText: string; shortSummary: string; description: string;
 isFeaturedOnHome: boolean; featuredBadge: string;
}

function initialForm(event: AdminEvent | null): EventFormState {
 return {
  title: event?.title ?? "", slug: event?.slug ?? "", type: event?.type ?? "event", category: event?.category ?? "SEMINAR",
  status: event?.status ?? "DRAFT", visibility: event?.visibility ?? "PUBLIC", date: event?.date ?? "",
  endDate: event?.endDate ?? "", startTime: event?.startTime ?? "", endTime: event?.endTime ?? "",
  venue: event?.venue ?? "", registrationUrl: event?.registrationUrl ?? "",
  registrationDeadline: toDhakaInputValue(event?.registrationDeadline), speakerName: event?.speakerName ?? "",
  speakerBio: event?.speakerBio ?? "", collaboratorsText: (event?.collaborators ?? []).join(", "),
  shortSummary: event?.shortSummary ?? "", description: event?.description ?? "",
  isFeaturedOnHome: event?.isFeaturedOnHome ?? false, featuredBadge: event?.featuredBadge ?? "",
 };
}

/* ------------------------------ Gallery row ------------------------------- */

function GalleryRow({
 eventId, item, index, total, busy, onMove, onUpdated, onDragProps,
}: {
 eventId: string;
 item: AdminEvent["gallery"][number];
 index: number;
 total: number;
 busy: boolean;
 onMove: (index: number, direction: -1 | 1) => void;
 onUpdated: (event: AdminEvent, message?: string) => void;
 onDragProps: DragHandleProps;
}) {
 const { toast } = useToast();
 const [caption, setCaption] = useState(item.caption);
 const [altText, setAltText] = useState(item.altText);
 const [saving, setSaving] = useState(false);
 const [confirmOpen, setConfirmOpen] = useState(false);
 const [deleting, setDeleting] = useState(false);
 const dirty = caption !== item.caption || altText !== item.altText;

 async function saveDetails() {
  setSaving(true);
  try {
   const response = await api.patch<{ item: AdminEvent }>(`/admin/events/${eventId}/gallery/${item.id}`, { caption, altText });
   onUpdated(response.item);
   toast("Photo caption saved.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSaving(false);
  }
 }

 async function deletePhoto() {
  setDeleting(true);
  try {
   const response = await api.del<{ item: AdminEvent }>(`/admin/events/${eventId}/gallery/${item.id}`);
   setConfirmOpen(false);
   onUpdated(response.item);
   toast("Photo deleted.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setConfirmOpen(false);
  } finally {
   setDeleting(false);
  }
 }

 return (
  <div {...onDragProps} className={cn("grid gap-4 border border-hairline bg-canvas-alt p-3 sm:grid-cols-[112px_1fr]", onDragProps.draggable && "cursor-grab active:cursor-grabbing")}>
   <div className="relative aspect-square w-full overflow-hidden border border-hairline bg-surface sm:w-28">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={item.urls.thumb} alt={item.altText || item.caption || "Event photo"} className="h-full w-full object-cover" draggable={false} />
    
   </div>
   <div className="min-w-0 space-y-3">
    <div className="grid gap-3 sm:grid-cols-2">
     <TextField label="Photo Caption (optional)" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={240} placeholder="Example: Students at the career fair" />
     <TextField label="Description for Screen Readers (optional)" value={altText} onChange={(e) => setAltText(e.target.value)} maxLength={300} placeholder="Example: Group photo of students and guests" />
    </div>
    <div className="flex flex-wrap items-center gap-2">
     <DragGrip />
     <MoveButtons index={index} total={total} busy={busy} onMove={onMove} label="event photo" />
     <Button size="sm" disabled={!dirty || saving || busy} onClick={() => void saveDetails()}>{saving ? "Saving..." : "Save Caption"}</Button>
     <Button variant="danger" size="sm" disabled={busy || deleting} onClick={() => setConfirmOpen(true)}>Delete Photo</Button>
    </div>
   </div>
   <ConfirmDialog open={confirmOpen} title="Delete this photo?" message="This photo will be removed from the event. This can't be undone." confirmLabel="Delete Photo" busy={deleting} onCancel={() => { if (!deleting) setConfirmOpen(false); }} onConfirm={() => void deletePhoto()} />
  </div>
 );
}

/* ------------------------------ Event editor ------------------------------ */

function EventEditor({
 event, onClose, onSaved, onUpdated, onDeleted,
}: {
 event: AdminEvent | null;
 onClose: () => void;
 onSaved: (item: AdminEvent) => void;
 onUpdated: (item: AdminEvent) => void;
 onDeleted: (id: string) => void;
}) {
 const { toast } = useToast();
 const [form, setForm] = useState<EventFormState>(() => initialForm(event));
 const [dirty, setDirty] = useState(false);
 const [saving, setSaving] = useState(false);
 const [featureBusy, setFeatureBusy] = useState(false);
 const [deleteOpen, setDeleteOpen] = useState(false);
 const [deleting, setDeleting] = useState(false);
 const [coverAlt, setCoverAlt] = useState(event?.coverImage?.altText ?? "");

 useUnsavedChanges(dirty && !saving);

 function update<K extends keyof EventFormState>(key: K, value: EventFormState[K]) {
  setForm((previous) => ({ ...previous, [key]: value }));
  setDirty(true);
 }

 const gallery = event ? [...event.gallery].sort((a, b) => a.order - b.order) : [];
 const galleryReorder = useReorder<AdminEvent["gallery"][number]>({
  items: gallery,
  setItems: (next) => {
   if (!event) return;
   onUpdated({ ...event, gallery: next.map((item, index) => ({ ...item, order: index })) });
  },
  getId: (item) => item.id,
  persist: async (orderedGalleryIds) => {
   if (!event) return;
   const response = await api.patch<{ item: AdminEvent }>(`/admin/events/${event.id}/gallery/reorder`, { orderedGalleryIds });
   onUpdated(response.item);
  },
  onError: (message) => {
   if (message) toast(message, "error");
  },
 });

 async function handleSave(submitEvent: FormEvent<HTMLFormElement>) {
  submitEvent.preventDefault();
  if (saving) return;
  if (!form.title.trim()) { toast("Please add an event title first.", "error"); return; }
  if (!form.date) { toast("Please choose a date first.", "error"); return; }
  const deadlineIso = form.registrationDeadline ? dhakaInputToIso(form.registrationDeadline) : null;
  if (form.registrationDeadline && !deadlineIso) { toast("The sign-up deadline isn't a valid date and time.", "error"); return; }
  const collaborators = form.collaboratorsText.split(",").map((value) => value.trim()).filter(Boolean);
  const payload = {
   title: form.title.trim(), ...(form.slug.trim() ? { slug: form.slug.trim().toLowerCase() } : {}),
   type: form.type, category: form.category, status: form.status, visibility: form.visibility,
   date: form.date, endDate: form.endDate || null, startTime: form.startTime, endTime: form.endTime || null,
   venue: form.venue.trim(), shortSummary: form.shortSummary.trim(), description: form.description.trim(),
   speakerName: form.speakerName.trim(), speakerBio: form.speakerBio.trim(), collaborators,
   registrationUrl: form.registrationUrl.trim(), registrationDeadline: deadlineIso,
   isFeaturedOnHome: form.isFeaturedOnHome, featuredBadge: form.featuredBadge.trim(),
  };
  setSaving(true);
  try {
   if (event) {
    const response = await api.patch<{ item: AdminEvent }>(`/admin/events/${event.id}`, payload);
    onUpdated(response.item);
    toast("Event saved.", "success");
   } else {
    const response = await api.post<{ item: AdminEvent }>("/admin/events", payload);
    onSaved(response.item);
    toast("Created. You can now add a cover photo and extra photos below.", "success");
   }
   setDirty(false);
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSaving(false);
  }
 }

 async function toggleFeatured() {
  if (!event) {
   update("isFeaturedOnHome", !form.isFeaturedOnHome);
   return;
  }
  setFeatureBusy(true);
  try {
   const response = await api.patch<{ item: AdminEvent }>(`/admin/events/${event.id}/feature`, {
    isFeaturedOnHome: !form.isFeaturedOnHome, featuredBadge: form.featuredBadge.trim(),
   });
   onUpdated(response.item);
   setForm((previous) => ({ ...previous, isFeaturedOnHome: response.item.isFeaturedOnHome, featuredBadge: response.item.featuredBadge }));
   toast(
    response.item.isFeaturedOnHome
     ? "This item is now shown at the top of the homepage. Any previous highlight was removed."
     : "Removed from the top of the homepage.",
    "success",
   );
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setFeatureBusy(false);
  }
 }

 async function uploadCover(file: File, helpers: UploadHelpers) {
  if (!event) return;
  const formData = new FormData();
  formData.append("image", file);
  formData.append("altText", coverAlt.trim());
  const response = await uploadWithProgress<{ item: AdminEvent }>(`/admin/events/${event.id}/cover`, formData, helpers.onProgress);
  onUpdated(response.item);
  setCoverAlt(response.item.coverImage?.altText ?? "");
  toast("Cover photo updated. The old cover photo was removed.", "success");
 }

 async function deleteCover() {
  if (!event) return;
  const response = await api.del<{ item: AdminEvent }>(`/admin/events/${event.id}/cover`);
  onUpdated(response.item);
  toast("Cover photo deleted.", "success");
 }

 async function addGallery(files: File[], helpers: UploadHelpers) {
  if (!event) return;
  const formData = new FormData();
  for (const file of files) formData.append("images", file);
  const response = await uploadWithProgress<{ item: AdminEvent }>(`/admin/events/${event.id}/gallery`, formData, helpers.onProgress);
  onUpdated(response.item);
  toast(files.length === 1 ? "Photo added to the event." : `${files.length} photos added to the event.`, "success");
 }

 async function deleteEvent() {
  if (!event) return;
  setDeleting(true);
  try {
   await api.del<{ success: boolean }>(`/admin/events/${event.id}`);
   setDeleteOpen(false);
   onDeleted(event.id);
   toast("Event deleted.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setDeleteOpen(false);
  } finally {
   setDeleting(false);
  }
 }

 return (
  <form onSubmit={handleSave} noValidate className="space-y-5">
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <button type="button" onClick={onClose} className="text-[13px] font-medium text-ink-secondary hover:text-ink">← Back to Events &amp; Programmes</button>
     <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-ink">
      {event ? `Edit: ${event.title}` : "New Event or Programme"}
     </h2>
     {event ? (
      <p className="mt-1 text-xs text-ink-muted">
       Page web link: /{event.slug} — {SCHEDULE_LABEL[event.scheduleState]} — Position {event.order + 1}
      </p>
     ) : null}
    </div>
    <div className="flex items-center gap-3">
     {dirty ? <span className="text-xs text-claret">You have unsaved changes</span> : null}
     <Button type="submit" variant="primary" disabled={saving}>
      {saving ? "Saving..." : event ? "Save Changes" : "Create & Continue"} <span aria-hidden>→</span>
     </Button>
    </div>
   </div>

   <SectionCard title="Event Details" description="Dates and times use Bangladesh time (Dhaka). All 7 days of the week work the same way.">
    <div className="grid gap-4 sm:grid-cols-2">
     <TextField
      className="sm:col-span-2"
      label="Event Title"
      value={form.title}
      onChange={(e) => update("title", e.target.value)}
      maxLength={160}
      placeholder="Example: Textile Career Fair 2026"
      required
     />
     <TextField
      label="Page Web Link (optional)"
      value={form.slug}
      onChange={(e) => update("slug", e.target.value)}
      maxLength={100}
      placeholder="Leave blank to create it automatically"
      hint="Created automatically from the title."
     />
     <SelectField label="What Is It?" value={form.type} onChange={(e) => update("type", e.target.value as EventType)}>
      <option value="event">Event</option>
      <option value="program">Programme</option>
     </SelectField>
     <SelectField label="Category" value={form.category} onChange={(e) => update("category", e.target.value as EventCategory)}>
      {CATEGORIES.map((category) => <option key={category} value={category}>{CATEGORY_LABEL[category]}</option>)}
     </SelectField>
     <SelectField label="Status" value={form.status} onChange={(e) => update("status", e.target.value as EventStatus)}>
      {STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}
     </SelectField>
     <SelectField
      label="Who Can See It?"
      value={form.visibility}
      onChange={(e) => update("visibility", e.target.value as EventVisibility)}
      hint="Published items marked 'Everyone' appear on the public website."
     >
      {VISIBILITIES.map((visibility) => <option key={visibility} value={visibility}>{VISIBILITY_LABEL[visibility]}</option>)}
     </SelectField>
     <TextField label="Event Date" type="date" value={form.date} onChange={(e) => update("date", e.target.value)} required />
     <TextField label="End Date (optional)" type="date" value={form.endDate} onChange={(e) => update("endDate", e.target.value)} />
     <TextField label="Start Time" type="time" value={form.startTime} onChange={(e) => update("startTime", e.target.value)} />
     <TextField label="End Time" type="time" value={form.endTime} onChange={(e) => update("endTime", e.target.value)} />
     <TextField label="Place / Venue" value={form.venue} onChange={(e) => update("venue", e.target.value)} maxLength={200} placeholder="Example: Main Auditorium, STEC" />
     <TextField label="Registration Link (optional)" value={form.registrationUrl} onChange={(e) => update("registrationUrl", e.target.value)} maxLength={600} placeholder="https://..." hint="Where people sign up for this event." />
     <TextField
      label="Sign-up Deadline (optional)"
      type="datetime-local"
      value={form.registrationDeadline}
      onChange={(e) => update("registrationDeadline", e.target.value)}
      hint="Bangladesh time (Dhaka)."
     />
    </div>
   </SectionCard>

   <SectionCard
    title="Show at Top of Homepage"
    description="Turn this on to highlight this event in the big box on the homepage. Only one item can be highlighted at a time — turning this on removes the highlight from any other item."
   >
    <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
     <TextField
      label="Highlight Label"
      value={form.featuredBadge}
      onChange={(e) => update("featuredBadge", e.target.value)}
      maxLength={80}
      placeholder="Example: Big Upcoming Event"
      hint="Example: Big Upcoming Event or Registration Open"
     />
     <div className="flex flex-wrap items-center gap-3">
      <Button variant={form.isFeaturedOnHome ? "primary" : "secondary"} disabled={featureBusy} onClick={() => void toggleFeatured()}>
       {featureBusy ? "Saving..." : form.isFeaturedOnHome ? "Shown at Top of Homepage ✓" : "Show at Top of Homepage"}
      </Button>
      {event ? null : <span className="text-xs text-ink-muted">Saved when you create this item.</span>}
     </div>
    </div>
   </SectionCard>

   <SectionCard title="Description & Guest" description="Tell visitors what will happen and who is speaking. Simple formatting like **bold** and - bullet lists works; unsafe code is cleaned automatically.">
    <TextAreaField
     label="Short Intro"
     rows={2}
     value={form.shortSummary}
     onChange={(e) => update("shortSummary", e.target.value)}
     maxLength={600}
     placeholder="One or two lines for the event card."
     hint="Shown on event cards."
    />
    <TextAreaField
     label="Full Description"
     rows={8}
     value={form.description}
     onChange={(e) => update("description", e.target.value)}
     maxLength={30000}
     placeholder="Write the full details here — what will happen, who should come, and what to bring."
     hint="Shown on the event page."
    />
    <div className="grid gap-4 sm:grid-cols-2">
     <TextField label="Guest / Speaker Name" value={form.speakerName} onChange={(e) => update("speakerName", e.target.value)} maxLength={160} placeholder="Example: Engr. Farhana Ahmed" />
     <TextField label="Partner Groups (separate with commas)" value={form.collaboratorsText} onChange={(e) => update("collaboratorsText", e.target.value)} placeholder="JTEC Career Club, TEA" />
    </div>
    <TextAreaField
     label="About the Guest / Speaker"
     rows={2}
     value={form.speakerBio}
     onChange={(e) => update("speakerBio", e.target.value)}
     maxLength={2000}
     placeholder="A short introduction to the guest or speaker."
    />
   </SectionCard>

   <SectionCard title="Event Photos" description="Add a cover photo for cards and extra photos for the event page. Photos are stored safely online.">
    {event ? (
     <>
      <ImageUploader
       label="Cover Photo"
       previewUrl={event.coverImage?.urls.card ?? null}
       previewAlt={event.coverImage?.altText || event.title}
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
      <div className="border-t border-hairline pt-5">
       <ImageUploader
        multiple
        label="Extra Event Photos"
        uploadLabel="Upload Event Photos"
        onUpload={addGallery}
       />
       {gallery.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">No extra photos yet. Click <strong>Upload Event Photos</strong> above to add them.</p>
       ) : (
        <div className="mt-3 space-y-3">
         {gallery.map((item, index) => (
          <GalleryRow
           key={item.id}
           eventId={event.id}
           item={item}
           index={index}
           total={gallery.length}
           busy={galleryReorder.busy}
           onMove={(from, direction) => galleryReorder.move(from, direction)}
           onUpdated={(updated, message) => { onUpdated(updated); if (message) toast(message, "success"); }}
           onDragProps={galleryReorder.handleProps(index)}
          />
         ))}
        </div>
       )}
      </div>
     </>
    ) : (
     <div className="border border-dashed border-line-strong bg-canvas-alt px-4 py-6 text-center">
      <p className="text-sm font-medium text-ink">Save this event once to add photos</p>
      <p className="mx-auto mt-1 max-w-[52ch] text-xs leading-5 text-ink-muted">
       Click <strong>Create &amp; Continue</strong> above. The Cover Photo and Extra Event Photos upload boxes will then appear right here.
      </p>
     </div>
    )}
   </SectionCard>

   <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
    <div className="flex gap-2">
     <Button variant="secondary" onClick={onClose}>← Back to Events &amp; Programmes</Button>
     {event ? <Button variant="danger" disabled={deleting} onClick={() => setDeleteOpen(true)}>Delete Event</Button> : null}
    </div>
    <Button type="submit" variant="primary" disabled={saving}>
     {saving ? "Saving..." : event ? "Save Changes" : "Create & Continue"} <span aria-hidden>→</span>
    </Button>
   </div>

   {event ? (
    <ConfirmDialog
     open={deleteOpen}
     title="Delete this event or programme?"
     message={`"${event.title}" and all of its photos will be permanently deleted. This can't be undone.`}
     confirmLabel="Delete Event"
     busy={deleting}
     onCancel={() => { if (!deleting) setDeleteOpen(false); }}
     onConfirm={() => void deleteEvent()}
    />
   ) : null}
   {event && form.date ? (
    <p className="text-xs text-ink-muted">
     Saved schedule: {formatDhakaRange(event.startAt, event.endAt)} (Bangladesh time) — {STATUS_LABEL[event.status]} — {VISIBILITY_LABEL[event.visibility]}
    </p>
   ) : null}
  </form>
 );
}

/* ------------------------------- Main panel ------------------------------- */

export function EventsPanel() {
 const { toast } = useToast();
 const [items, setItems] = useState<AdminEvent[]>([]);
 const [loading, setLoading] = useState(true);
 const [listError, setListError] = useState<string | null>(null);
 const [editingId, setEditingId] = useState<string | null>(null);
 const [creating, setCreating] = useState(false);
 const [deleteTarget, setDeleteTarget] = useState<AdminEvent | null>(null);
 const [deleting, setDeleting] = useState(false);
 const [busyId, setBusyId] = useState<string | null>(null);
 const [reviewBusy, setReviewBusy] = useState<string | null>(null);

 const fetchEvents = useCallback(async () => {
  try {
   const response = await api.get<{ items: AdminEvent[] }>("/admin/events");
   return { items: response.items, error: null as string | null };
  } catch (cause) {
   return { items: [] as AdminEvent[], error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   const result = await fetchEvents();
   if (!active) return;
   if (result.error) setListError(result.error);
   else setItems(result.items);
   setLoading(false);
  })();
  return () => { active = false; };
 }, [fetchEvents]);

 function replaceItem(updated: AdminEvent) {
  setItems((previous) => previous.map((entry) => (entry.id === updated.id ? updated : entry)));
 }

 const reorder = useReorder<AdminEvent>({
  items,
  setItems,
  getId: (item) => item.id,
  persist: async (orderedIds) => {
   const response = await api.patch<{ items: AdminEvent[] }>("/admin/events/reorder", { orderedIds });
   setItems(response.items);
  },
  onError: (message) => { if (message) toast(message, "error"); },
 });

 async function quickFeature(item: AdminEvent) {
  if (busyId) return;
  setBusyId(item.id);
  try {
   const response = await api.patch<{ item: AdminEvent }>(`/admin/events/${item.id}/feature`, { isFeaturedOnHome: !item.isFeaturedOnHome });
   const result = response.item;
   setItems((previous) => previous.map((entry) => entry.id === result.id ? result : result.isFeaturedOnHome ? { ...entry, isFeaturedOnHome: false } : entry));
   toast(
    result.isFeaturedOnHome
     ? `"${result.title}" is now shown at the top of the homepage.`
     : `"${result.title}" was removed from the top of the homepage.`,
    "success",
   );
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setBusyId(null);
  }
 }

 async function quickStatus(item: AdminEvent, status: EventStatus) {
  if (busyId || status === item.status) return;
  setBusyId(item.id);
  try {
   const response = await api.patch<{ item: AdminEvent }>(`/admin/events/${item.id}`, { status });
   replaceItem(response.item);
   toast(`"${response.item.title}" is now marked ${STATUS_LABEL[status]}.`, "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setBusyId(null);
  }
 }

 async function reviewProposal(item: AdminEvent, decision: "approve" | "reject") {
  setReviewBusy(item.id);
  try {
   const response = await api.patch<{ item: AdminEvent }>(`/admin/events/${item.id}/review`, { decision });
   replaceItem(response.item);
   toast(
    decision === "approve"
     ? `"${item.title}" was approved and published.`
     : `"${item.title}" was rejected.`,
    "success",
   );
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setReviewBusy(null);
  }
 }

 async function confirmDelete() {
  if (!deleteTarget) return;
  setDeleting(true);
  try {
   await api.del(`/admin/events/${deleteTarget.id}`);
   setItems((previous) => previous.filter((entry) => entry.id !== deleteTarget.id));
   setDeleteTarget(null);
   toast("Event deleted.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setDeleteTarget(null);
  } finally {
   setDeleting(false);
  }
 }

 if (creating) {
  return (
   <EventEditor
    key="new-event"
    event={null}
    onClose={() => setCreating(false)}
    onSaved={(item) => { setItems((previous) => [...previous, item]); setCreating(false); setEditingId(item.id); }}
    onUpdated={replaceItem}
    onDeleted={() => undefined}
   />
  );
 }

 if (editingId) {
  const current = items.find((item) => item.id === editingId);
  if (current) {
   return (
    <EventEditor
     key={current.id}
     event={current}
     onClose={() => setEditingId(null)}
     onSaved={replaceItem}
     onUpdated={replaceItem}
     onDeleted={(id) => { setItems((previous) => previous.filter((entry) => entry.id !== id)); setEditingId(null); }}
    />
   );
  }
 }

 const proposals = items.filter((item) => item.status === "PENDING_ADMIN");

 return (
  <div className="space-y-5">
   <div className="flex flex-wrap items-start justify-between gap-3">
    <p className="max-w-[70ch] text-[13px] leading-6 text-ink-secondary">
     Add and edit events and programmes. Use <strong>Move Up</strong> /{" "}
     <strong>Move Down</strong> (or drag) to change the order, turn on{" "}
     <strong>Show at Top of Homepage</strong> to highlight one item in the
     big homepage box, and review events sent in by CRs before they go live.
    </p>
    <Button variant="primary" onClick={() => setCreating(true)}>+ Add Event or Programme</Button>
   </div>

   {listError ? <Notice tone="error">{listError}</Notice> : null}

   {proposals.length > 0 ? (
    <SectionCard
     title="Events Waiting for Approval"
     description="These were sent in by CRs. Click Approve & Publish to put them on the website, or Reject to decline."
    >
     <div className="space-y-3">
      {proposals.map((item) => (
       <div key={item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-amber-50/50 p-3.5">
        <div className="min-w-0">
         <p className="font-display text-base font-semibold text-ink">{item.title}</p>
         <p className="mt-1 text-xs text-ink-muted">
          {item.type === "program" ? "Programme" : "Event"} — {CATEGORY_LABEL[item.category]} — {item.date}
          {item.submittedBy ? ` — Sent by ${item.submittedBy}` : ""}
         </p>
         {item.shortSummary ? <p className="mt-1.5 max-w-[70ch] text-[13px] leading-6 text-ink-secondary">{item.shortSummary}</p> : null}
        </div>
        <div className="flex items-center gap-2">
         <Button variant="primary" size="sm" disabled={reviewBusy === item.id} onClick={() => void reviewProposal(item, "approve")}>Approve &amp; Publish</Button>
         <Button variant="danger" size="sm" disabled={reviewBusy === item.id} onClick={() => void reviewProposal(item, "reject")}>Reject</Button>
        </div>
       </div>
      ))}
     </div>
    </SectionCard>
   ) : null}

   {loading ? (
    <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((index) => <div key={index} className="h-24 animate-pulse border border-hairline bg-surface/60" />)}</div>
   ) : items.length === 0 ? (
    <div className="arch-grid border border-hairline px-6 py-14 text-center">
     <p className={MICRO_LABEL}>No events or programmes yet</p>
     <p className="mx-auto mt-2 max-w-[48ch] text-sm leading-6 text-ink-secondary">
      Click <strong>+ Add Event or Programme</strong> to create your first one. Only items marked <strong>Published</strong> and <strong>Everyone</strong> show up on the public website.
     </p>
     <Button variant="primary" className="mt-4" onClick={() => setCreating(true)}>+ Add Event or Programme</Button>
    </div>
   ) : (
    <ul className="space-y-3">
     {items.map((item, index) => (
      <li
       key={item.id}
       {...reorder.handleProps(index)}
       className={cn(
        "border border-hairline bg-canvas p-4 transition-colors sm:p-5",
        reorder.dragIndex === index && "opacity-50",
        reorder.overIndex === index && reorder.dragIndex !== null && "border-accent",
        reorder.dragIndex !== null && reorder.dragIndex !== index && "cursor-grab",
       )}
      >
       <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="flex min-w-0 items-start gap-3">
         <span className="mt-1.5"><DragGrip /></span>
         <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
           <span className="font-medium text-navy">{item.type === "program" ? "Programme" : "Event"}</span>
           <span className="text-ink-muted">{CATEGORY_LABEL[item.category]}</span>
           <span className="text-ink-muted">{VISIBILITY_LABEL[item.visibility]}</span>
           {item.isFeaturedOnHome ? <span className="text-claret">Shown at Top of Homepage</span> : null}
          </div>
          <h3 className="mt-1.5 font-display text-lg font-semibold leading-snug tracking-[-0.01em] text-ink">{item.title}</h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
           <span className={cn("inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium", STATUS_TONE[item.status])}>{STATUS_LABEL[item.status]}</span>
           <span className="tabular-nums">{formatDhakaRange(item.startAt, item.endAt)}</span>
           {item.venue ? <span>{item.venue}</span> : null}
           <span>{SCHEDULE_LABEL[item.scheduleState]}</span>
           <span>
            {item.gallery.length} extra photo{item.gallery.length === 1 ? "" : "s"} — {item.coverImage ? "cover photo added" : "no cover photo"}
           </span>
          </p>
         </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 xl:justify-end">
         <label className="flex items-center gap-1.5">
          <span className="sr-only">Status for {item.title}</span>
          <select
           aria-label={`Status for ${item.title}`}
           value={item.status}
           disabled={busyId === item.id || reorder.busy}
           onChange={(e) => void quickStatus(item, e.target.value as EventStatus)}
           className={cn(INPUT_CLASS, "w-auto px-2.5 py-1.5 text-xs")}
          >
           {STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}
          </select>
         </label>
         <Button variant={item.isFeaturedOnHome ? "primary" : "secondary"} size="sm" disabled={busyId === item.id || reorder.busy} onClick={() => void quickFeature(item)}>
          {item.isFeaturedOnHome ? "Shown at Top of Homepage ✓" : "Show at Top of Homepage"}
         </Button>
         <Button variant="secondary" size="sm" disabled={reorder.busy} onClick={() => setEditingId(item.id)}>Edit</Button>
         <Button variant="danger" size="sm" disabled={reorder.busy} onClick={() => setDeleteTarget(item)}>Delete</Button>
         <MoveButtons index={index} total={items.length} busy={reorder.busy} onMove={reorder.move} label={item.title} />
        </div>
       </div>
      </li>
     ))}
    </ul>
   )}

   <ConfirmDialog
    open={deleteTarget !== null}
    title="Delete this event or programme?"
    message={`"${deleteTarget?.title ?? ""}" and all of its photos will be permanently deleted. This can't be undone.`}
    confirmLabel="Delete Event"
    busy={deleting}
    onCancel={() => { if (!deleting) setDeleteTarget(null); }}
    onConfirm={() => void confirmDelete()}
   />
  </div>
 );
}
