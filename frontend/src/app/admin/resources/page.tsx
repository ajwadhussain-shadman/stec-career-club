"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { CinemaModal } from "@/components/admin/CinemaModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DrivePreviewModal } from "@/components/admin/DrivePreviewModal";
import { Button, INPUT_CLASS, MICRO_LABEL, Notice, SelectField, TextAreaField, TextField } from "@/components/admin/ui";
import { useToast } from "@/components/admin/Toast";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { AdminCohort, ExamType, Paginated, ResourceDepartment, ResourceKind, ResourceVisibility, StudyResource } from "@/types/admin";

const DEPARTMENTS: ResourceDepartment[] = ["YARN", "FABRIC", "WET_PROCESS", "APPAREL", "COMMON"];
const EXAM_TYPES: ExamType[] = ["TERM_TEST", "MID", "FINAL", "QUIZ", "LAB_FINAL", "OTHER"];
const VISIBILITIES: ResourceVisibility[] = ["COHORT", "DEPARTMENT", "ALL_STUDENTS"];
const DEPARTMENT_LABEL: Record<ResourceDepartment, string> = {
 YARN: "Yarn Engineering",
 FABRIC: "Fabric Engineering",
 WET_PROCESS: "Wet Process Engineering",
 APPAREL: "Apparel Engineering",
 COMMON: "Common (All Departments)",
};
const VISIBILITY_LABEL: Record<ResourceVisibility, string> = {
 COHORT: "Own Batch Only",
 DEPARTMENT: "Whole Department",
 ALL_STUDENTS: "All Students",
};
const EXAM_TYPE_LABEL: Record<ExamType, string> = {
 TERM_TEST: "Term Test",
 MID: "Midterm",
 FINAL: "Final Exam",
 QUIZ: "Quiz",
 LAB_FINAL: "Lab Final",
 OTHER: "Other",
};
const DRIVE_TYPE_LABEL: Record<StudyResource["driveType"], string> = {
 FILE: "Drive File",
 FOLDER: "Drive Folder",
 DOC: "Google Doc",
 SHEET: "Google Sheet",
 SLIDES: "Google Slides",
};

interface Filters { kind: string; department: string; needsCheck: string; search: string }
const EMPTY: Filters = { kind: "", department: "", needsCheck: "", search: "" };

interface ResourceForm {
 kind: ResourceKind; title: string; description: string; department: ResourceDepartment; levelTerm: string; courseCode: string;
 courseTitle: string; examType: string; examYear: string; batchLabel: string; driveUrl: string; cohortId: string; visibility: ResourceVisibility;
}

function AdminResourcesContent() {
 const searchParams = useSearchParams();
 const initialFilterApplied = useRef(false);
 const { toast } = useToast();
 const [items, setItems] = useState<StudyResource[]>([]);
 const [cohorts, setCohorts] = useState<AdminCohort[]>([]);
 const [draft, setDraft] = useState<Filters>(EMPTY);
 const [filters, setFilters] = useState<Filters>(EMPTY);
 const [ready, setReady] = useState(false);
 const [page, setPage] = useState(1);
 const [totalPages, setTotalPages] = useState(1);
 const [total, setTotal] = useState(0);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [editor, setEditor] = useState<{ mode: "new" } | { mode: "edit"; item: StudyResource } | null>(null);
 const [form, setForm] = useState<ResourceForm | null>(null);
 const [saving, setSaving] = useState(false);
 const [modalError, setModalError] = useState<string | null>(null);
 const [deleteTarget, setDeleteTarget] = useState<StudyResource | null>(null);
 const [deleting, setDeleting] = useState(false);
 const [preview, setPreview] = useState<StudyResource | null>(null);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const response = await api.get<{ items: AdminCohort[] }>("/admin/cohorts");
    if (active) setCohorts(response.items);
   } catch { /* optional for rendering */ }
  })();
  return () => { active = false; };
 }, []);

 useEffect(() => {
  // Overview links arrive with a status filter, e.g. /admin/resources?needsCheck=true.
  // Read the URL after the first await so the effect does not update state synchronously.
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active || initialFilterApplied.current) return;
   initialFilterApplied.current = true;
   const needsCheck = searchParams.get("needsCheck");
   const initial: Filters =
    needsCheck === "true" || needsCheck === "false"
     ? { ...EMPTY, needsCheck }
     : EMPTY;
   setDraft(initial);
   setFilters(initial);
   setReady(true);
  })();
  return () => {
   active = false;
  };
 }, [searchParams]);

 const fetchResources = useCallback(async () => {
  if (!ready) return { response: null, error: null as string | null };
  try {
   const params = new URLSearchParams({ page: String(page), limit: "15" });
   if (filters.kind) params.set("kind", filters.kind);
   if (filters.department) params.set("department", filters.department);
   if (filters.needsCheck) params.set("needsCheck", filters.needsCheck);
   if (filters.search.trim()) params.set("search", filters.search.trim());
   const response = await api.get<Paginated<StudyResource>>(`/admin/resources?${params.toString()}`);
   return { response, error: null as string | null };
  } catch (cause) {
   return { response: null, error: errorMessage(cause) };
  }
 }, [page, filters, ready]);

 useEffect(() => {
  if (!ready) return;
  let active = true;
  void (async () => {
   const result = await fetchResources();
   if (!active || !result.response) {
    if (active && result.error) setError(result.error);
    if (active) setLoading(false);
    return;
   }
   setItems(result.response.items);
   setTotal(result.response.pagination.total);
   setTotalPages(result.response.pagination.totalPages);
   setError(null);
   setLoading(false);
  })();
  return () => { active = false; };
 }, [fetchResources, ready]);

 function apply(event: FormEvent) {
  event.preventDefault();
  setPage(1); setFilters(draft); setLoading(true); setItems([]);
 }

 function reset() {
  setDraft(EMPTY); setFilters(EMPTY); setPage(1); setLoading(true); setItems([]);
 }

 function openNew() {
  setModalError(null);
  setForm({
   kind: "NOTE", title: "", description: "", department: "COMMON", levelTerm: "L-1 T-1", courseCode: "", courseTitle: "",
   examType: "TERM_TEST", examYear: "", batchLabel: "", driveUrl: "", cohortId: cohorts[0]?.id ?? "", visibility: "COHORT",
  });
  setEditor({ mode: "new" });
 }

 function openEdit(item: StudyResource) {
  setModalError(null);
  setForm({
   kind: item.kind, title: item.title, description: item.description, department: item.department, levelTerm: item.levelTerm,
   courseCode: item.courseCode, courseTitle: item.courseTitle, examType: item.examType ?? "TERM_TEST", examYear: item.examYear ? String(item.examYear) : "",
   batchLabel: item.batchLabel, driveUrl: item.driveUrl, cohortId: item.cohortId, visibility: item.visibility,
  });
  setEditor({ mode: "edit", item });
 }

 function updateForm<K extends keyof ResourceForm>(key: K, value: ResourceForm[K]) {
  setForm((previous) => (previous ? { ...previous, [key]: value } : previous));
 }

 async function saveResource(event: FormEvent) {
  event.preventDefault();
  if (!form || !editor || saving) return;
  setSaving(true); setModalError(null);
  try {
   const payload: Record<string, unknown> = {
    kind: form.kind, title: form.title.trim(), description: form.description.trim(), department: form.department,
    levelTerm: form.levelTerm.trim(), courseCode: form.courseCode.trim().toUpperCase(), courseTitle: form.courseTitle.trim(),
    examType: form.kind === "QUESTION" && form.examType ? form.examType : null,
    examYear: form.kind === "QUESTION" && form.examYear.trim() ? Number(form.examYear) : null,
    batchLabel: form.batchLabel.trim(), cohortId: form.cohortId, visibility: form.visibility,
   };
   if (editor.mode === "new" || form.driveUrl.trim() !== editor.item.driveUrl) {
    payload.driveUrl = form.driveUrl.trim();
   }
   if (editor.mode === "new") {
    const response = await api.post<{ item: StudyResource }>("/admin/resources", payload);
    setItems((previous) => [response.item, ...previous]);
    toast("Link added. Only the Drive link was saved — no file is stored here.", "success");
   } else {
    const response = await api.patch<{ item: StudyResource }>(`/admin/resources/${editor.item.id}`, payload);
    setItems((previous) => previous.map((entry) => (entry.id === response.item.id ? response.item : entry)));
    toast(response.item.needsCheck ? "Link saved." : "Link saved. If you changed the link, the “Needs New Link” flag was cleared.", "success");
   }
   setEditor(null);
   const refreshed = await fetchResources();
   if (refreshed.response) { setItems(refreshed.response.items); setTotal(refreshed.response.pagination.total); setTotalPages(refreshed.response.pagination.totalPages); }
  } catch (cause) {
   setModalError(errorMessage(cause));
  } finally {
   setSaving(false);
  }
 }

 async function confirmDelete() {
  if (!deleteTarget) return;
  setDeleting(true);
  try {
   await api.del(`/admin/resources/${deleteTarget.id}`);
   setItems((previous) => previous.filter((entry) => entry.id !== deleteTarget.id));
   toast("Link deleted. Nothing was removed from Google Drive.", "success");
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
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div>
     <p className={MICRO_LABEL}>Study Links</p>
     <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">Notes &amp; Past Questions</h1>
     <p className="mt-1 max-w-[78ch] text-[13px] leading-6 text-ink-secondary">
      Share lecture notes and previous exam questions as Google Drive or
      Google Docs links only. No PDFs or files are uploaded here. Paste a
      Google Drive link shared as <strong>&ldquo;Anyone with the link can view&rdquo;</strong>.
      Only links starting with <code className="font-mono text-xs">https://drive.google.com</code> or{" "}
      <code className="font-mono text-xs">https://docs.google.com</code> work.
      Links marked <span className="font-medium text-claret">Needs New Link</span> are shown first.
     </p>
    </div>
    <Button variant="primary" onClick={openNew}>+ Add Link</Button>
   </div>

   <form onSubmit={apply} className="grid gap-3 border border-hairline bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
    <label className="lg:col-span-2"><span className={cn(MICRO_LABEL, "mb-1.5 block")}>Search</span><input value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} placeholder="Search by title, course code or course name" className={INPUT_CLASS} /></label>
    <SelectField label="Type" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>
     <option value="">All Types</option>
     <option value="NOTE">Lecture Notes</option>
     <option value="QUESTION">Past Exam Questions</option>
    </SelectField>
    <SelectField label="Department" value={draft.department} onChange={(e) => setDraft({ ...draft, department: e.target.value })}>
     <option value="">All Departments</option>{DEPARTMENTS.map((dept) => <option key={dept} value={dept}>{DEPARTMENT_LABEL[dept]}</option>)}
    </SelectField>
    <SelectField label="Link Status" value={draft.needsCheck} onChange={(e) => setDraft({ ...draft, needsCheck: e.target.value })}>
     <option value="">All Links</option>
     <option value="true">Needs New Link</option>
     <option value="false">Working Links</option>
    </SelectField>
    <div className="flex items-center gap-2"><Button type="submit" variant="primary" size="sm">Apply Filters</Button><Button variant="ghost" size="sm" onClick={reset}>Reset</Button></div>
   </form>

   {error ? <Notice tone="error">{error}</Notice> : null}

   {loading ? (
    <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse border border-hairline bg-surface/60" />)}</div>
   ) : items.length === 0 ? (
    <div className="arch-grid border border-hairline px-6 py-14 text-center">
     <p className={MICRO_LABEL}>No links in this view</p>
     <p className="mx-auto mt-2 max-w-[52ch] text-sm leading-6 text-ink-secondary">
      Click <strong>+ Add Link</strong> to share a Google Drive or Google Docs link.
      Ask contributors to set sharing to &ldquo;Anyone with the link can view&rdquo; and to start
      file names with <code className="font-mono text-xs">01_</code>, <code className="font-mono text-xs">02_</code>, <code className="font-mono text-xs">10_</code> so they sort in page order.
     </p>
    </div>
   ) : (
    <ul className="space-y-3">
     {items.map((item) => (
      <li key={item.id} className="border border-hairline bg-canvas p-4 sm:p-5">
       <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
         <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <span className={item.kind === "NOTE" ? "rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary" : "rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-navy"}>{item.kind === "NOTE" ? "Lecture Note" : "Past Exam Question"}</span>
          <span className="text-ink-secondary">{DEPARTMENT_LABEL[item.department]} — {item.levelTerm} — {VISIBILITY_LABEL[item.visibility]}</span>
          <span className="text-ink-muted">{DRIVE_TYPE_LABEL[item.driveType]}</span>
          {item.needsCheck ? <span className="inline-flex items-center rounded-md bg-claret/10 px-2 py-0.5 text-[11px] font-medium text-claret">Needs New Link — {item.brokenReportCount} report{item.brokenReportCount === 1 ? "" : "s"}</span> : null}
         </div>
         <h2 className="mt-1.5 font-display text-lg font-semibold leading-snug text-ink">{item.title}</h2>
         <p className="mt-0.5 text-[13px] text-ink-secondary">{item.courseCode} — {item.courseTitle}{item.examType ? ` — ${EXAM_TYPE_LABEL[item.examType]}` : ""}{item.examYear ? ` ${item.examYear}` : ""}{item.batchLabel ? ` — ${item.batchLabel}` : ""}</p>
         {item.description ? <p className="mt-1.5 max-w-[80ch] text-[13px] leading-6 text-ink-secondary">{item.description}</p> : null}
         <p className="mt-1 break-all font-mono text-[11px] text-ink-muted">{item.driveUrl}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
         <Button variant="secondary" size="sm" onClick={() => setPreview(item)}>Preview</Button>
         <a href={item.openUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-lg border border-hairline px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-navy hover:text-navy">Open Link ↗</a>
         <Button variant="secondary" size="sm" onClick={() => openEdit(item)}>{item.needsCheck ? "Add New Link" : "Edit"}</Button>
         <Button variant="danger" size="sm" onClick={() => setDeleteTarget(item)}>Delete</Button>
        </div>
       </div>
      </li>
     ))}
    </ul>
   )}

   {totalPages > 1 ? (
    <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
     <Button variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => { setPage((p) => Math.max(1, p - 1)); setLoading(true); }}>← Previous Page</Button>
     <p className="text-xs text-ink-muted">Page {page} of {totalPages} — {total} link{total === 1 ? "" : "s"}</p>
     <Button variant="secondary" size="sm" disabled={page >= totalPages || loading} onClick={() => { setPage((p) => Math.min(totalPages, p + 1)); setLoading(true); }}>Next Page →</Button>
    </div>
   ) : null}

   <CinemaModal open={editor !== null && form !== null} onClose={() => { if (!saving) setEditor(null); }} title={editor?.mode === "edit" ? `Edit Link: ${editor.item.title}` : "Add Google Drive Link"} description="Google Drive or Google Docs links only. No files are uploaded or stored here." maxWidthClass="max-w-3xl">
    {form ? (
     <form onSubmit={saveResource} className="space-y-4">
      {modalError ? <Notice tone="error">{modalError}</Notice> : null}
      <div className="rounded-lg bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-900">
       <strong>Tip:</strong> In Google Drive, set the file or folder to{" "}
       <strong>&ldquo;Anyone with the link → Viewer&rdquo;</strong>. For folders with many pages, start file names with{" "}
       <code className="font-mono">01_</code>, <code className="font-mono">02_</code>,{" "}
       <code className="font-mono">10_</code> so they sort in the right order.
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
       <SelectField label="Type" value={form.kind} onChange={(e) => updateForm("kind", e.target.value as ResourceKind)}>
        <option value="NOTE">Lecture Note</option>
        <option value="QUESTION">Past Exam Question</option>
       </SelectField>
       <SelectField label="Who Can See It?" value={form.visibility} onChange={(e) => updateForm("visibility", e.target.value as ResourceVisibility)} hint="Lecture notes usually go to the student's own batch. Past questions often go to the whole department or all students.">
        {VISIBILITIES.map((v) => <option key={v} value={v}>{VISIBILITY_LABEL[v]}</option>)}
       </SelectField>
       <TextField className="sm:col-span-2" label="Title" value={form.title} onChange={(e) => updateForm("title", e.target.value)} maxLength={200} placeholder="Example: Yarn Manufacturing Midterm Notes" required />
       <SelectField label="Department" value={form.department} onChange={(e) => updateForm("department", e.target.value as ResourceDepartment)}>
        {DEPARTMENTS.map((dept) => <option key={dept} value={dept}>{DEPARTMENT_LABEL[dept]}</option>)}
       </SelectField>
       <TextField label="Level & Term" value={form.levelTerm} onChange={(e) => updateForm("levelTerm", e.target.value)} maxLength={40} placeholder="Example: L-1 T-1" required />
       <TextField label="Course Code" value={form.courseCode} onChange={(e) => updateForm("courseCode", e.target.value)} maxLength={24} placeholder="Example: YE 101" required />
       <TextField label="Course Name" value={form.courseTitle} onChange={(e) => updateForm("courseTitle", e.target.value)} maxLength={160} placeholder="Example: Yarn Manufacturing" required />
       <SelectField label="Batch" value={form.cohortId} onChange={(e) => updateForm("cohortId", e.target.value)} hint="Which batch owns this link? This also controls which class representative (CR) can edit it.">
        <option value="">Choose a batch…</option>
        {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{DEPARTMENT_LABEL[cohort.department]} — {cohort.batchLabel}</option>)}
       </SelectField>
       <TextField label="Batch Label (optional)" value={form.batchLabel} onChange={(e) => updateForm("batchLabel", e.target.value)} maxLength={80} placeholder="Example: Batch 12" />
       {form.kind === "QUESTION" ? (
        <>
         <SelectField label="Exam Type" value={form.examType} onChange={(e) => updateForm("examType", e.target.value)}>
          {EXAM_TYPES.map((value) => <option key={value} value={value}>{EXAM_TYPE_LABEL[value]}</option>)}
         </SelectField>
         <TextField label="Exam Year" type="number" min={2000} max={2100} value={form.examYear} onChange={(e) => updateForm("examYear", e.target.value)} placeholder="Example: 2025" />
        </>
       ) : null}
      </div>
      <TextField
       label="Google Drive or Google Docs Link"
       value={form.driveUrl}
       onChange={(e) => updateForm("driveUrl", e.target.value)}
       maxLength={600}
       placeholder="https://drive.google.com/file/d/… or https://docs.google.com/document/d/…"
       required
       hint="Must start with https://drive.google.com or https://docs.google.com. Files, folders, Docs, Sheets and Slides work."
      />
      <TextAreaField label="Short Description (optional)" rows={2} value={form.description} onChange={(e) => updateForm("description", e.target.value)} maxLength={1000} placeholder="What is inside this link? Example: Chapters 1–4 class notes." />
      <div className="flex justify-end gap-2 pt-1">
       <Button variant="secondary" disabled={saving} onClick={() => setEditor(null)}>Cancel</Button>
       <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving..." : editor?.mode === "edit" ? "Save Link" : "Add Link"}</Button>
      </div>
     </form>
    ) : null}
   </CinemaModal>

   <DrivePreviewModal
    key={preview?.id ?? "no-preview"}
    open={preview !== null}
    onClose={() => setPreview(null)}
    resource={preview ? { title: preview.title, driveType: preview.driveType, driveId: preview.driveId, resourceKey: preview.resourceKey, embedUrl: preview.embedUrl, openUrl: preview.openUrl, downloadUrl: preview.downloadUrl } : null}
   />

   <ConfirmDialog open={deleteTarget !== null} title="Delete this link?" message={`"${deleteTarget?.title ?? ""}" will be removed from Notes & Past Questions. Nothing is removed from Google Drive.`} confirmLabel="Delete Link" busy={deleting} onCancel={() => { if (!deleting) setDeleteTarget(null); }} onConfirm={() => void confirmDelete()} />
  </div>
 );
}

function AdminResourcesFallback() {
 return (
  <div className="space-y-5" aria-busy="true" aria-label="Loading study links">
   <div className="h-9 w-64 animate-pulse rounded-lg bg-surface" />
   <div className="h-24 border border-hairline bg-surface/60" />
   <div className="space-y-3">
    {[0, 1, 2].map((i) => <div key={i} className="h-28 border border-hairline bg-surface/60" />)}
   </div>
  </div>
 );
}

export default function AdminResourcesPage() {
 return (
  <Suspense fallback={<AdminResourcesFallback />}>
   <AdminResourcesContent />
  </Suspense>
 );
}
