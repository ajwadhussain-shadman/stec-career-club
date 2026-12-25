"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CinemaModal } from "@/components/admin/CinemaModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/Toast";
import {
 Button,
 Notice,
 SelectField,
 TextAreaField,
 TextField,
} from "@/components/admin/ui";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import {
 CR_PRIORITY_LABEL,
 CR_PRIORITY_TONE,
 crApiPath,
} from "@/lib/cr";
import { dhakaDateKey, formatDhakaDate } from "@/lib/dhakaTime";
import { useNow } from "@/lib/useNow";
import type { PortalAnnouncement } from "@/types/portal";
import type { CrAnnouncementsResponse } from "@/types/cr";
import {
 PORTAL_CARD,
 PortalBadge,
 PortalEmpty,
 PortalError,
 PortalLoading,
 PortalPageHeading,
} from "@/components/portal/PortalUi";

interface NoticeFormState {
 title: string;
 body: string;
 priority: "NORMAL" | "URGENT";
 expiryDate: string;
}

const EMPTY_FORM: NoticeFormState = {
 title: "",
 body: "",
 priority: "NORMAL",
 expiryDate: "",
};

function formFromNotice(item: PortalAnnouncement): NoticeFormState {
 return {
  title: item.title,
  body: item.body,
  priority: item.priority,
  expiryDate: item.expiresAt ? dhakaDateKey(item.expiresAt) : "",
 };
}

function expiryLabel(expiresAt: string | null, now: number): string {
 if (!expiresAt) return "";
 const time = new Date(expiresAt).getTime();
 if (Number.isNaN(time)) return "";
 if (time <= now) return `Ended on ${formatDhakaDate(expiresAt)}`;
 return `Ends on ${formatDhakaDate(expiresAt)}`;
}

export function CrAnnouncementsPage() {
 const { toast } = useToast();
 const now = useNow(60_000);
 const [data, setData] = useState<CrAnnouncementsResponse | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const [editor, setEditor] = useState<{ mode: "add" } | { mode: "edit"; item: PortalAnnouncement } | null>(null);
 const [form, setForm] = useState<NoticeFormState>(EMPTY_FORM);
 const [formError, setFormError] = useState<string | null>(null);
 const [saving, setSaving] = useState(false);
 const [deleteTarget, setDeleteTarget] = useState<PortalAnnouncement | null>(null);

 const fetchAnnouncements = useCallback(async () => {
  try {
   const response = await api.get<CrAnnouncementsResponse>(crApiPath("/cr/announcements"));
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null as CrAnnouncementsResponse | null, error: errorMessage(cause) };
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   const result = await fetchAnnouncements();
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
 }, [fetchAnnouncements]);

 async function reload() {
  const result = await fetchAnnouncements();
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
  const result = await fetchAnnouncements();
  if (result.response) {
   setData(result.response);
   setError(null);
  } else {
   setError(result.error);
  }
  setLoading(false);
 }

 function openAdd() {
  setForm(EMPTY_FORM);
  setFormError(null);
  setEditor({ mode: "add" });
 }

 function openEdit(item: PortalAnnouncement) {
  setForm(formFromNotice(item));
  setFormError(null);
  setEditor({ mode: "edit", item });
 }

 async function submitNotice(event: FormEvent) {
  event.preventDefault();
  if (!editor || saving) return;
  setFormError(null);
  if (!form.title.trim() || !form.body.trim()) {
   setFormError("Add a title and the notice text before saving.");
   return;
  }
  const payload = {
   title: form.title.trim(),
   body: form.body.trim(),
   priority: form.priority,
   expiresAt: form.expiryDate
    ? new Date(`${form.expiryDate}T23:59:59+06:00`).toISOString()
    : null,
  };
  setSaving(true);
  try {
   if (editor.mode === "edit") {
    await api.patch(crApiPath(`/cr/announcements/${editor.item.id}`), payload);
    toast("Notice updated.", "success");
   } else {
    await api.post(crApiPath("/cr/announcements"), payload);
    toast("Notice posted for your batch.", "success");
   }
   setEditor(null);
   await reload();
  } catch (cause) {
   setFormError(errorMessage(cause));
  } finally {
   setSaving(false);
  }
 }

 async function confirmDelete() {
  if (!deleteTarget || saving) return;
  setSaving(true);
  try {
   await api.del(crApiPath(`/cr/announcements/${deleteTarget.id}`));
   toast("Notice deleted.", "success");
   setDeleteTarget(null);
   await reload();
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setDeleteTarget(null);
  } finally {
   setSaving(false);
  }
 }

 const items = data?.items ?? [];

 if (loading && !data) return <PortalLoading label="Loading batch notices" />;
 if (error && !data) {
  return <PortalError message={error} onRetry={() => void retry()} />;
 }

 return (
  <div className="space-y-5">
   <PortalPageHeading
    title="Batch Notices"
    description="Post notices for your own batch only. Students in your batch see active notices in their Student Portal. Public and all-student notices are managed by club admins."
    actions={
     <Button variant="primary" onClick={openAdd}>
      + New Batch Notice
     </Button>
    }
   />

   {error ? <Notice tone="error">{error}</Notice> : null}

   {items.length === 0 ? (
    <PortalEmpty title="No batch notices yet">
     <p>Use “New Batch Notice” to share an update, reminder, or urgent notice with your batch.</p>
    </PortalEmpty>
   ) : (
    <ul className="space-y-3">
     {items.map((notice) => {
      const ended = Boolean(
       notice.expiresAt &&
        now !== null &&
        new Date(notice.expiresAt).getTime() <= now,
      );
      return (
       <li
        key={notice.id}
        className={cn(
         PORTAL_CARD,
         "p-5 sm:p-6",
         notice.priority === "URGENT" && !ended && "bg-amber-50/60",
         ended && "opacity-80",
        )}
       >
        <div className="flex flex-wrap items-start justify-between gap-3">
         <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
           <PortalBadge
            label={CR_PRIORITY_LABEL[notice.priority] ?? notice.priority}
            tone={CR_PRIORITY_TONE[notice.priority] ?? "bg-surface text-ink-secondary"}
           />
           {ended ? (
            <PortalBadge label="Ended" tone="bg-surface text-ink-muted" />
           ) : null}
           <span className="text-xs text-ink-muted">
            For your batch
            {notice.createdAt ? ` — posted ${formatDhakaDate(notice.createdAt)}` : ""}
           </span>
          </div>
          <h2 className="mt-2 font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-ink">
           {notice.title}
          </h2>
          <p className="mt-2 max-w-[78ch] whitespace-pre-line text-[13px] leading-6 text-ink-secondary">
           {notice.body}
          </p>
          {notice.expiresAt ? (
           <p className="mt-2 text-xs text-ink-muted">
            {expiryLabel(notice.expiresAt, now ?? 0)}
           </p>
          ) : (
           <p className="mt-2 text-xs text-ink-muted">Stays visible until you edit or delete it.</p>
          )}
         </div>
         <div className="flex shrink-0 flex-wrap gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => openEdit(notice)}>
           Edit
          </Button>
          <Button size="sm" variant="danger" onClick={() => setDeleteTarget(notice)}>
           Delete
          </Button>
         </div>
        </div>
       </li>
      );
     })}
    </ul>
   )}

   <CinemaModal
    open={editor !== null}
    onClose={() => { if (!saving) setEditor(null); }}
    title={editor?.mode === "edit" ? "Edit Batch Notice" : "New Batch Notice"}
    description="This notice is visible only to approved students in your batch. It will not appear as a public notice."
    maxWidthClass="max-w-xl"
   >
    <form onSubmit={submitNotice} className="space-y-4">
     {formError ? <Notice tone="error">{formError}</Notice> : null}
     <TextField
      label="Notice Title"
      value={form.title}
      onChange={(e) => setForm({ ...form, title: e.target.value })}
      maxLength={200}
      placeholder="Example: Class routine change for Sunday"
     />
     <TextAreaField
      label="Notice Text"
      rows={5}
      value={form.body}
      onChange={(e) => setForm({ ...form, body: e.target.value })}
      maxLength={5000}
      placeholder="Write a clear, short notice for your batch."
     />
     <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
       label="How Important Is It?"
       value={form.priority}
       onChange={(e) => setForm({ ...form, priority: e.target.value as "NORMAL" | "URGENT" })}
      >
       <option value="NORMAL">Normal</option>
       <option value="URGENT">Urgent</option>
      </SelectField>
      <TextField
       label="End Date (optional)"
       type="date"
       value={form.expiryDate}
       onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
       hint="The notice hides automatically after this date. Leave blank to keep it visible."
      />
     </div>
     <div className="flex justify-end gap-2">
      <Button variant="secondary" disabled={saving} onClick={() => setEditor(null)}>Cancel</Button>
      <Button type="submit" variant="primary" disabled={saving}>
       {saving ? "Saving..." : editor?.mode === "edit" ? "Save Notice" : "Post Notice"}
      </Button>
     </div>
    </form>
   </CinemaModal>

   <ConfirmDialog
    open={deleteTarget !== null}
    title="Delete this batch notice?"
    message={
     deleteTarget
      ? `"${deleteTarget.title}" will be removed from your batch notices. Students will no longer see it.`
      : ""
    }
    confirmLabel="Delete Notice"
    busy={saving}
    onCancel={() => { if (!saving) setDeleteTarget(null); }}
    onConfirm={() => void confirmDelete()}
   />
  </div>
 );
}
