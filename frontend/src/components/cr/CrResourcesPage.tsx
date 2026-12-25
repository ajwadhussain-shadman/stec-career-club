"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { CinemaModal } from "@/components/admin/CinemaModal";
import { DrivePreviewModal } from "@/components/admin/DrivePreviewModal";
import { useToast } from "@/components/admin/Toast";
import {
 Button,
 INPUT_CLASS,
 Notice,
 SelectField,
 TextAreaField,
 TextField,
} from "@/components/admin/ui";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { crApiPath } from "@/lib/cr";
import { departmentLabel } from "@/lib/portal";
import type { PortalResource, PortalResourceKind } from "@/types/portal";
import type { CrResourcesResponse } from "@/types/cr";
import {
 PORTAL_CARD,
 PORTAL_LABEL,
 PortalBadge,
 PortalEmpty,
 PortalError,
 PortalPageHeading,
} from "@/components/portal/PortalUi";

const EXAM_TYPE_OPTIONS = [
 { value: "", label: "Choose exam type (optional)" },
 { value: "TERM_TEST", label: "Term Test" },
 { value: "MID", label: "Midterm" },
 { value: "FINAL", label: "Final" },
 { value: "QUIZ", label: "Quiz" },
 { value: "LAB_FINAL", label: "Lab Final" },
 { value: "OTHER", label: "Other" },
] as const;

const EXAM_TYPE_LABEL: Record<string, string> = {
 TERM_TEST: "Term Test",
 MID: "Midterm",
 FINAL: "Final",
 QUIZ: "Quiz",
 LAB_FINAL: "Lab Final",
 OTHER: "Other",
};

interface ResourceFormState {
 kind: PortalResourceKind;
 title: string;
 courseCode: string;
 courseTitle: string;
 levelTerm: string;
 description: string;
 examType: string;
 examYear: string;
 driveUrl: string;
}

function emptyResourceForm(levelTerm = ""): ResourceFormState {
 return {
  kind: "NOTE",
  title: "",
  courseCode: "",
  courseTitle: "",
  levelTerm,
  description: "",
  examType: "",
  examYear: "",
  driveUrl: "",
 };
}

function resourceFormFromItem(item: PortalResource): ResourceFormState {
 return {
  kind: item.kind,
  title: item.title,
  courseCode: item.courseCode,
  courseTitle: item.courseTitle,
  levelTerm: item.levelTerm,
  description: item.description,
  examType: item.examType ?? "",
  examYear: item.examYear ? String(item.examYear) : "",
  driveUrl: item.driveUrl,
 };
}

export function CrResourcesPage() {
 const { toast } = useToast();
 const [data, setData] = useState<CrResourcesResponse | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const [draftQuery, setDraftQuery] = useState("");
 const [query, setQuery] = useState("");
 const [kind, setKind] = useState("");
 const [levelTerm, setLevelTerm] = useState("");

 const [preview, setPreview] = useState<PortalResource | null>(null);
 const [deleteTarget, setDeleteTarget] = useState<PortalResource | null>(null);
 const [editor, setEditor] = useState<{ mode: "add" } | { mode: "edit"; item: PortalResource } | null>(null);
 const [form, setForm] = useState<ResourceFormState>(emptyResourceForm());
 const [formError, setFormError] = useState<string | null>(null);
 const [saving, setSaving] = useState(false);

 const fetchResources = useCallback(async () => {
  try {
   const params = new URLSearchParams();
   if (query.trim()) params.set("q", query.trim());
   if (kind) params.set("kind", kind);
   if (levelTerm) params.set("levelTerm", levelTerm);
   const search = params.toString();
   const response = await api.get<CrResourcesResponse>(
    crApiPath(`/cr/resources${search ? `?${search}` : ""}`),
   );
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null as CrResourcesResponse | null, error: errorMessage(cause) };
  }
 }, [query, kind, levelTerm]);

 const applyResult = useCallback((result: CrResourcesResponse) => {
  setData(result);
  setError(null);
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   const result = await fetchResources();
   if (!active) return;
   if (result.response) applyResult(result.response);
   else setError(result.error);
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [fetchResources, applyResult]);

 async function reload() {
  const result = await fetchResources();
  if (result.response) applyResult(result.response);
  else setError(result.error);
 }

 async function retry() {
  setLoading(true);
  setError(null);
  const result = await fetchResources();
  if (result.response) applyResult(result.response);
  else setError(result.error);
  setLoading(false);
 }

 function applySearch(event: FormEvent) {
  event.preventDefault();
  setQuery(draftQuery.trim());
 }

 function clearFilters() {
  setDraftQuery("");
  setQuery("");
  setKind("");
  setLevelTerm("");
 }

 function openAdd() {
  setForm(emptyResourceForm(data?.availableLevelTerms[0] ?? data?.cohort.activeLevelTerm ?? ""));
  setFormError(null);
  setEditor({ mode: "add" });
 }

 function openEdit(item: PortalResource) {
  setForm(resourceFormFromItem(item));
  setFormError(null);
  setEditor({ mode: "edit", item });
 }

 function updateField<K extends keyof ResourceFormState>(key: K, value: ResourceFormState[K]) {
  setForm((previous) => ({ ...previous, [key]: value }));
 }

 async function submitResource(event: FormEvent) {
  event.preventDefault();
  if (!editor || saving) return;
  setFormError(null);
  if (
   !form.title.trim() ||
   !form.courseCode.trim() ||
   !form.courseTitle.trim() ||
   !form.levelTerm.trim() ||
   !form.driveUrl.trim()
  ) {
   setFormError("Add the title, course code, course name, level and term, and Google Drive link.");
   return;
  }
  let examYear: number | null = null;
  if (form.kind === "QUESTION" && form.examYear.trim()) {
   const parsedYear = Number(form.examYear.trim());
   if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2100) {
    setFormError("Exam year must be a whole year between 2000 and 2100.");
    return;
   }
   examYear = parsedYear;
  }

  const payload = {
   kind: form.kind,
   title: form.title.trim(),
   description: form.description.trim(),
   levelTerm: form.levelTerm.trim(),
   courseCode: form.courseCode.trim(),
   courseTitle: form.courseTitle.trim(),
   examType: form.kind === "QUESTION" && form.examType ? form.examType : null,
   examYear: form.kind === "QUESTION" ? examYear : null,
   driveUrl: form.driveUrl.trim(),
  };

  setSaving(true);
  try {
   if (editor.mode === "edit") {
    await api.patch(crApiPath(`/cr/resources/${editor.item.id}`), payload);
    toast(
     editor.item.needsCheck ? "Link fixed. Students can open it again." : "Study link updated.",
     "success",
    );
   } else {
    await api.post(crApiPath("/cr/resources"), payload);
    toast("Study link added.", "success");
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
   await api.del(crApiPath(`/cr/resources/${deleteTarget.id}`));
   toast("Study link deleted.", "success");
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
 const availableLevelTerms = data?.availableLevelTerms ?? [];
 const hasFilters = Boolean(query.trim() || kind || levelTerm);

 return (
  <div className="space-y-5">
   <PortalPageHeading
    title="Notes & Questions"
    description="Share Google Drive links for lecture notes and past questions with your own batch only. Files are never uploaded or stored on this website."
    actions={
     <Button variant="primary" onClick={openAdd}>
      + Add Study Link
     </Button>
    }
   />

   <div className="rounded-xl border border-hairline bg-canvas-alt px-4 py-3.5 text-[13px] leading-6 text-ink-secondary">
    <p>
     <strong className="font-semibold text-ink">
      Set sharing to &ldquo;Anyone with the link can view&rdquo; before pasting.
     </strong>{" "}
     Students cannot open a link that is still private.
    </p>
    <p className="mt-1.5 text-xs leading-5 text-ink-muted">
     Leading-zero filename tip: if a file name starts with 0 (for example
     01.pdf), check that Google Drive kept the leading zero in its title before sharing.
    </p>
   </div>

   <form
    onSubmit={applySearch}
    className="grid gap-3 rounded-2xl border border-hairline bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
   >
    <label className="lg:col-span-5">
     <span className={PORTAL_LABEL}>Search by title or course</span>
     <input
      value={draftQuery}
      onChange={(e) => setDraftQuery(e.target.value)}
      maxLength={120}
      placeholder="Example: Yarn Manufacturing or YE 101"
      className={INPUT_CLASS}
     />
    </label>
    <label className="lg:col-span-3">
     <span className={PORTAL_LABEL}>Show</span>
     <select
      value={kind}
      onChange={(e) => setKind(e.target.value)}
      className={cn(INPUT_CLASS, "appearance-auto")}
     >
      <option value="">All resources</option>
      <option value="NOTE">Lecture Notes</option>
      <option value="QUESTION">Past Questions</option>
     </select>
    </label>
    <label className="lg:col-span-2">
     <span className={PORTAL_LABEL}>Level &amp; Term</span>
     <select
      value={levelTerm}
      onChange={(e) => setLevelTerm(e.target.value)}
      className={cn(INPUT_CLASS, "appearance-auto")}
     >
      <option value="">All levels</option>
      {availableLevelTerms.map((term) => (
       <option key={term} value={term}>{term}</option>
      ))}
     </select>
    </label>
    <div className="flex flex-wrap gap-2 lg:col-span-2">
     <Button type="submit" variant="primary" className="flex-1">Search</Button>
     {hasFilters ? (
      <Button type="button" variant="ghost" onClick={clearFilters}>Clear</Button>
     ) : null}
    </div>
   </form>

   {error && data ? (
    <p role="alert" className="rounded-lg bg-claret/10 px-3.5 py-2.5 text-[13px] leading-6 text-claret">
     {error}
    </p>
   ) : null}

   {loading ? (
    <div className="space-y-3" aria-busy="true">
     {[0, 1, 2].map((item) => (
      <div key={item} className="h-36 animate-pulse rounded-2xl bg-surface" />
     ))}
    </div>
   ) : error && !data ? (
    <PortalError message={error} onRetry={() => void retry()} />
   ) : items.length === 0 ? (
    <PortalEmpty
     title={hasFilters ? "No study links match these filters" : "No study links for your batch yet"}
    >
     <p>
      {hasFilters
       ? "Try a different search word or clear the filters to see everything shared with your batch."
       : "Use “Add Study Link” to share a Google Drive link for a lecture note or past question with your batch."}
     </p>
     {hasFilters ? (
      <Button className="mt-4" variant="secondary" onClick={clearFilters}>Clear Filters</Button>
     ) : null}
    </PortalEmpty>
   ) : (
    <>
     <p className="text-xs text-ink-muted">
      Showing {items.length} study link{items.length === 1 ? "" : "s"} for your batch
     </p>
     <div className="space-y-3">
      {items.map((item) => {
       const meta = [
        departmentLabel(item.department),
        item.levelTerm,
        item.examType ? EXAM_TYPE_LABEL[item.examType] ?? item.examType : "",
        item.examYear ? String(item.examYear) : "",
       ]
        .filter(Boolean)
        .join(" — ");
       return (
        <article
         key={item.id}
         className={cn(
          PORTAL_CARD,
          "p-5 sm:p-6",
          item.needsCheck && "border-claret/30 bg-claret/[0.02]",
         )}
        >
         <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
           <div className="flex flex-wrap items-center gap-2">
            <PortalBadge
             label={item.kind === "NOTE" ? "Lecture Note" : "Past Question"}
             tone={item.kind === "NOTE" ? "bg-accent-soft text-navy" : "bg-amber-50 text-amber-800"}
            />
            {item.needsCheck ? (
             <PortalBadge label="Needs New Link" tone="bg-claret/10 text-claret" />
            ) : null}
           </div>
           <h2 className="mt-2 font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-ink">
            {item.title}
           </h2>
           <p className="mt-1 text-[13px] font-medium text-ink-secondary">
            {item.courseCode} — {item.courseTitle}
           </p>
           <p className="mt-1 text-xs leading-5 text-ink-muted">{meta}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
           {item.needsCheck ? (
            <Button variant="primary" size="sm" onClick={() => openEdit(item)}>
             Fix Link
            </Button>
           ) : null}
           <Button variant="secondary" size="sm" onClick={() => setPreview(item)}>
            Preview
           </Button>
           {!item.needsCheck ? (
            <Button variant="secondary" size="sm" onClick={() => openEdit(item)}>
             Edit
            </Button>
           ) : null}
           <Button variant="danger" size="sm" onClick={() => setDeleteTarget(item)}>
            Delete
           </Button>
          </div>
         </div>
         {item.needsCheck ? (
          <p className="mt-3 rounded-lg bg-claret/10 px-3.5 py-2.5 text-[13px] leading-6 text-claret">
           Students reported this link as broken ({item.brokenReportCount} report
           {item.brokenReportCount === 1 ? "" : "s"}). Paste a new Google Drive link to fix it.
          </p>
         ) : null}
         {item.description.trim() ? (
          <p className="mt-3 max-w-[76ch] whitespace-pre-line text-[13px] leading-6 text-ink-secondary">
           {item.description}
          </p>
         ) : null}
        </article>
       );
      })}
     </div>
    </>
   )}

   <CinemaModal
    open={editor !== null}
    onClose={() => { if (!saving) setEditor(null); }}
    title={editor?.mode === "edit" ? (editor.item.needsCheck ? "Fix Study Link" : "Edit Study Link") : "Add Study Link"}
    description="Share a Google Drive or Google Docs link for your batch only. Set sharing to “Anyone with the link can view” before pasting."
    maxWidthClass="max-w-2xl"
   >
    <form onSubmit={submitResource} className="space-y-4">
     {formError ? <Notice tone="error">{formError}</Notice> : null}
     <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
       label="Type"
       value={form.kind}
       onChange={(e) => updateField("kind", e.target.value as PortalResourceKind)}
      >
       <option value="NOTE">Lecture Note</option>
       <option value="QUESTION">Past Question</option>
      </SelectField>
      <TextField
       label="Title"
       value={form.title}
       onChange={(e) => updateField("title", e.target.value)}
       maxLength={200}
       placeholder="Example: Chapter 3 — Yarn Twist Notes"
      />
      <TextField
       label="Course Code"
       value={form.courseCode}
       onChange={(e) => updateField("courseCode", e.target.value)}
       maxLength={24}
       placeholder="Example: YE 101"
      />
      <TextField
       label="Course Name"
       value={form.courseTitle}
       onChange={(e) => updateField("courseTitle", e.target.value)}
       maxLength={160}
       placeholder="Example: Yarn Manufacturing"
      />
      <TextField
       label="Level & Term"
       value={form.levelTerm}
       onChange={(e) => updateField("levelTerm", e.target.value)}
       maxLength={40}
       placeholder="Example: L-1 T-1"
      />
      {form.kind === "QUESTION" ? (
       <>
        <SelectField
         label="Exam Type (optional)"
         value={form.examType}
         onChange={(e) => updateField("examType", e.target.value)}
        >
         {EXAM_TYPE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
         ))}
        </SelectField>
        <TextField
         label="Exam Year (optional)"
         type="number"
         min={2000}
         max={2100}
         value={form.examYear}
         onChange={(e) => updateField("examYear", e.target.value)}
         placeholder="Example: 2026"
        />
       </>
      ) : null}
     </div>
     <TextField
      label="Google Drive or Google Docs Link"
      value={form.driveUrl}
      onChange={(e) => updateField("driveUrl", e.target.value)}
      maxLength={600}
      placeholder="Paste the Google Drive or Google Docs link here"
      hint="Only HTTPS links from drive.google.com or docs.google.com are accepted. Set sharing to “Anyone with the link can view” first."
     />
     <TextAreaField
      label="Short Description (optional)"
      rows={2}
      value={form.description}
      onChange={(e) => updateField("description", e.target.value)}
      maxLength={1000}
      placeholder="Example: Covers twist factor, yarn count, and numerical problems."
     />
     <p className="rounded-lg bg-canvas-alt px-3.5 py-2.5 text-xs leading-5 text-ink-secondary">
      Reminder: after pasting a new link, open it in a private window to check
      that students can view it. Updating a broken link clears the “Needs New Link” mark.
     </p>
     <div className="flex justify-end gap-2">
      <Button variant="secondary" disabled={saving} onClick={() => setEditor(null)}>Cancel</Button>
      <Button type="submit" variant="primary" disabled={saving}>
       {saving ? "Saving..." : editor?.mode === "edit" ? "Save Study Link" : "Add Study Link"}
      </Button>
     </div>
    </form>
   </CinemaModal>

   <ConfirmDialog
    open={deleteTarget !== null}
    title="Delete this study link?"
    message={
     deleteTarget
      ? `"${deleteTarget.title}" will be removed for your batch. The Google Drive file itself is not deleted.`
      : ""
    }
    confirmLabel="Delete Study Link"
    busy={saving}
    onCancel={() => { if (!saving) setDeleteTarget(null); }}
    onConfirm={() => void confirmDelete()}
   />

   <DrivePreviewModal
    open={preview !== null}
    resource={preview}
    onClose={() => setPreview(null)}
   />
  </div>
 );
}
