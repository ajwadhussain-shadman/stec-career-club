"use client";

import Image from "next/image";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CinemaModal } from "@/components/admin/CinemaModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ImageUploader, PHOTO_FORMATS_NOTE, type UploadHelpers } from "@/components/admin/ImageUploader";
import { useToast } from "@/components/admin/Toast";
import {
 Button,
 Notice,
 TextAreaField,
 TextField,
} from "@/components/admin/ui";
import { api, errorMessage, uploadWithProgress } from "@/lib/api";
import { cn } from "@/lib/cn";
import {
 CR_EVENT_STATUS_LABEL,
 CR_EVENT_STATUS_TONE,
 crApiPath,
} from "@/lib/cr";
import { dhakaDateKey, formatDhakaRange } from "@/lib/dhakaTime";
import type { AdminEvent } from "@/types/admin";
import type { CrEventsResponse } from "@/types/cr";
import {
 PORTAL_CARD,
 PortalBadge,
 PortalEmpty,
 PortalError,
 PortalLoading,
 PortalPageHeading,
} from "@/components/portal/PortalUi";

interface EventFormState {
 title: string;
 date: string;
 startTime: string;
 endTime: string;
 venue: string;
 shortSummary: string;
 description: string;
}

function todayDhakaKey(): string {
 return dhakaDateKey(new Date().toISOString());
}

function emptyEventForm(): EventFormState {
 return {
  title: "",
  date: todayDhakaKey(),
  startTime: "09:00",
  endTime: "",
  venue: "",
  shortSummary: "",
  description: "",
 };
}

function eventFormFromItem(item: AdminEvent): EventFormState {
 return {
  title: item.title,
  date: item.date,
  startTime: item.startTime,
  endTime: item.endTime ?? "",
  venue: item.venue,
  shortSummary: item.shortSummary,
  description: item.description,
 };
}

function isEditable(item: AdminEvent): boolean {
 return item.status === "DRAFT" || item.status === "PENDING_ADMIN";
}

export function CrEventsPage() {
 const { toast } = useToast();
 const [data, setData] = useState<CrEventsResponse | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const [editor, setEditor] = useState<{ mode: "add" } | { mode: "edit"; item: AdminEvent } | null>(null);
 const [form, setForm] = useState<EventFormState>(emptyEventForm());
 const [formError, setFormError] = useState<string | null>(null);
 const [saving, setSaving] = useState(false);
 const [deleteTarget, setDeleteTarget] = useState<AdminEvent | null>(null);
 const [deleting, setDeleting] = useState(false);

 const fetchEvents = useCallback(async () => {
  try {
   const response = await api.get<CrEventsResponse>(crApiPath("/cr/events"));
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null as CrEventsResponse | null, error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   const result = await fetchEvents();
   if (!active) return;
   if (result.response) {
    setData(result.response);
    setError(null);
   } else {
    setError(result.error);
   }
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [fetchEvents]);

 async function reload() {
  const result = await fetchEvents();
  if (result.response) {
   setData(result.response);
   setError(null);
  } else {
   setError(result.error);
  }
 }

 async function retry() {
  setLoading(true);
  setError(null);
  const result = await fetchEvents();
  if (result.response) {
   setData(result.response);
   setError(null);
  } else {
   setError(result.error);
  }
  setLoading(false);
 }

 function openAdd() {
  setForm(emptyEventForm());
  setFormError(null);
  setEditor({ mode: "add" });
 }

 function openEdit(item: AdminEvent) {
  if (!isEditable(item)) return;
  setForm(eventFormFromItem(item));
  setFormError(null);
  setEditor({ mode: "edit", item });
 }

 async function saveIdea(saveAsDraft: boolean) {
  if (!editor || saving) return;
  setFormError(null);
  if (!form.title.trim() || !form.date || !form.startTime) {
   setFormError("Add a title, date, and start time before saving.");
   return;
  }
  if (form.endTime && form.endTime <= form.startTime) {
   setFormError("End time must be later than start time.");
   return;
  }

  const payload = {
   title: form.title.trim(),
   date: form.date,
   startTime: form.startTime,
   endTime: form.endTime || null,
   venue: form.venue.trim(),
   shortSummary: form.shortSummary.trim(),
   description: form.description.trim(),
   saveAsDraft,
  };

  setSaving(true);
  try {
   const response =
    editor.mode === "edit"
     ? await api.patch<{ item: AdminEvent }>(crApiPath(`/cr/events/${editor.item.id}`), payload)
     : await api.post<{ item: AdminEvent }>(crApiPath("/cr/events"), payload);
   setEditor({ mode: "edit", item: response.item });
   toast(
    saveAsDraft
     ? "Saved as a draft. You can add a cover photo below and send it for review when ready."
     : "Sent to the Admin for review. You can still add a cover photo below.",
    "success",
   );
   await reload();
  } catch (cause) {
   setFormError(errorMessage(cause));
  } finally {
   setSaving(false);
  }
 }

 async function submitForReview(event: FormEvent) {
  event.preventDefault();
  await saveIdea(false);
 }

 async function uploadCover(file: File, helpers: UploadHelpers) {
  if (!editor || editor.mode !== "edit") return;
  const formData = new FormData();
  formData.append("image", file);
  const response = await uploadWithProgress<{ item: AdminEvent }>(
   crApiPath(`/cr/events/${editor.item.id}/cover`),
   formData,
   helpers.onProgress,
  );
  setEditor({ mode: "edit", item: response.item });
  toast("Cover photo updated. The old photo was removed.", "success");
  await reload();
 }

 async function handleUpload(files: File[], helpers: UploadHelpers) {
  const file = files[0];
  if (!file) return;
  await uploadCover(file, helpers);
 }

 async function deleteCover() {
  if (!editor || editor.mode !== "edit") return;
  const response = await api.del<{ item: AdminEvent }>(
   crApiPath(`/cr/events/${editor.item.id}/cover`),
  );
  setEditor({ mode: "edit", item: response.item });
  toast("Cover photo deleted.", "success");
  await reload();
 }

 async function confirmDelete() {
  if (!deleteTarget || deleting) return;
  setDeleting(true);
  try {
   await api.del(crApiPath(`/cr/events/${deleteTarget.id}`));
   toast("Event idea deleted.", "success");
   setDeleteTarget(null);
   await reload();
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setDeleteTarget(null);
  } finally {
   setDeleting(false);
  }
 }

 const items = data?.items ?? [];

 if (loading && !data) return <PortalLoading label="Loading event ideas" />;
 if (error && !data) {
  return <PortalError message={error} onRetry={() => void retry()} />;
 }

 return (
  <div className="space-y-5">
   <PortalPageHeading
    title="Event Ideas"
    description="Suggest events, workshops, seminars, or campus programmes for your batch and the wider club. Event ideas go live after the Admin approves them."
    actions={
     <Button variant="primary" onClick={openAdd}>
      + New Event Idea
     </Button>
    }
   />

   <p className="rounded-lg border border-hairline bg-canvas-alt px-4 py-3 text-[13px] leading-6 text-ink-secondary">
    Event ideas go live after the Admin approves them. You can save an idea
    as a draft first, add a cover photo, and send it for review when ready.
   </p>

   {error ? <Notice tone="error">{error}</Notice> : null}

   {items.length === 0 ? (
    <PortalEmpty title="No event ideas yet">
     <p>Use “New Event Idea” to suggest a workshop, seminar, career session, or campus programme.</p>
    </PortalEmpty>
   ) : (
    <ul className="space-y-3">
     {items.map((item) => {
      const editable = isEditable(item);
      return (
       <li key={item.id} className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
        <div className="flex flex-wrap items-start justify-between gap-4">
         <div className="flex min-w-0 flex-1 flex-wrap items-start gap-4">
          {item.coverImage ? (
           <Image
            src={item.coverImage.urls.card}
            alt={item.coverImage.altText || item.title}
            width={128}
            height={80}
            unoptimized
            className="h-20 w-32 shrink-0 border border-hairline object-cover"
           />
          ) : null}
          <div className="min-w-0 flex-1">
           <div className="flex flex-wrap items-center gap-2">
            <PortalBadge
             label={CR_EVENT_STATUS_LABEL[item.status] ?? item.status}
             tone={CR_EVENT_STATUS_TONE[item.status] ?? "bg-surface text-ink-secondary"}
            />
            <span className="text-xs text-ink-muted">
             {formatDhakaRange(item.startAt, item.endAt)}
            </span>
           </div>
           <h2 className="mt-2 font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-ink">
            {item.title}
           </h2>
           {item.venue.trim() ? (
            <p className="mt-1 text-[13px] text-ink-secondary">Venue: {item.venue}</p>
           ) : null}
           {item.shortSummary.trim() ? (
            <p className="mt-2 max-w-[72ch] whitespace-pre-line text-[13px] leading-6 text-ink-secondary">
             {item.shortSummary}
            </p>
           ) : null}
           {!editable ? (
            <p className="mt-2 text-xs text-ink-muted">
             {item.status === "PUBLISHED"
              ? "Approved and live on the website. Only an Admin can edit this event now."
              : "Archived. Only an Admin can change this event now."}
            </p>
           ) : null}
          </div>
         </div>
         {editable ? (
          <div className="flex shrink-0 flex-wrap gap-1.5">
           <Button size="sm" variant="secondary" onClick={() => openEdit(item)}>
            Edit
           </Button>
           <Button size="sm" variant="danger" onClick={() => setDeleteTarget(item)}>
            Delete
           </Button>
          </div>
         ) : null}
        </div>
       </li>
      );
     })}
    </ul>
   )}

   <CinemaModal
    open={editor !== null}
    onClose={() => { if (!saving) setEditor(null); }}
    title={editor?.mode === "edit" ? "Edit Event Idea" : "New Event Idea"}
    description="Event ideas go live after the Admin approves them. Save a draft to keep working on it, or send it for review when ready."
    maxWidthClass="max-w-2xl"
   >
    <div className="space-y-5">
     {editor?.mode === "edit" ? (
      <ImageUploader
       label="Cover Photo (optional)"
       hint={PHOTO_FORMATS_NOTE}
       previewUrl={editor.item.coverImage?.urls.card ?? null}
       previewAlt={editor.item.coverImage?.altText || editor.item.title}
       uploadLabel="Upload Cover Photo"
       replaceLabel="Replace Cover Photo"
       deleteLabel="Delete Cover Photo"
       onUpload={(files, helpers) => handleUpload(files, helpers)}
       onReplace={(file, helpers) => uploadCover(file, helpers)}
       onDelete={deleteCover}
      />
     ) : (
      <p className="rounded-lg bg-canvas-alt px-3.5 py-2.5 text-xs leading-5 text-ink-secondary">
       Save this idea once to add a cover photo. You can upload the photo
       right after saving.
      </p>
     )}

     <form onSubmit={submitForReview} className="space-y-4">
      {formError ? <Notice tone="error">{formError}</Notice> : null}
      <TextField
       label="Title"
       value={form.title}
       onChange={(e) => setForm({ ...form, title: e.target.value })}
       maxLength={160}
       placeholder="Example: Career Talk on Textile Sustainability"
      />
      <div className="grid gap-4 sm:grid-cols-3">
       <TextField
        label="Date"
        type="date"
        value={form.date}
        onChange={(e) => setForm({ ...form, date: e.target.value })}
       />
       <TextField
        label="Start Time"
        type="time"
        value={form.startTime}
        onChange={(e) => setForm({ ...form, startTime: e.target.value })}
       />
       <TextField
        label="End Time (optional)"
        type="time"
        value={form.endTime}
        onChange={(e) => setForm({ ...form, endTime: e.target.value })}
       />
      </div>
      <TextField
       label="Venue"
       value={form.venue}
       onChange={(e) => setForm({ ...form, venue: e.target.value })}
       maxLength={200}
       placeholder="Example: STEC Seminar Hall"
      />
      <TextAreaField
       label="Short Intro"
       rows={2}
       value={form.shortSummary}
       onChange={(e) => setForm({ ...form, shortSummary: e.target.value })}
       maxLength={600}
       placeholder="One or two short sentences shown on event cards."
      />
      <TextAreaField
       label="Full Details"
       rows={5}
       value={form.description}
       onChange={(e) => setForm({ ...form, description: e.target.value })}
       maxLength={30000}
       placeholder="Explain what will happen, who it is for, and what students should bring or prepare."
      />
      <div className="flex flex-wrap justify-end gap-2">
       <Button variant="secondary" disabled={saving} onClick={() => setEditor(null)}>
        Cancel
       </Button>
       <Button
        variant="secondary"
        disabled={saving}
        onClick={() => void saveIdea(true)}
       >
        {saving ? "Saving..." : "Save as Draft"}
       </Button>
       <Button type="submit" variant="primary" disabled={saving}>
        {saving ? "Saving..." : "Send for Admin Review"}
       </Button>
      </div>
     </form>
    </div>
   </CinemaModal>

   <ConfirmDialog
    open={deleteTarget !== null}
    title="Delete this event idea?"
    message={
     deleteTarget
      ? `"${deleteTarget.title}"${deleteTarget.coverImage ? " and its cover photo" : ""} will be removed. This cannot be undone.`
      : ""
    }
    confirmLabel="Delete Event Idea"
    busy={deleting}
    onCancel={() => { if (!deleting) setDeleteTarget(null); }}
    onConfirm={() => void confirmDelete()}
   />
  </div>
 );
}
