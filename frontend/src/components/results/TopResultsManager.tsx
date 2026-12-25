"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ImageUploader, type UploadHelpers } from "@/components/admin/ImageUploader";
import { useToast } from "@/components/admin/Toast";
import {
 Button,
 CheckboxField,
 MICRO_LABEL,
 Notice,
 SelectField,
 TextAreaField,
 TextField,
} from "@/components/admin/ui";
import { MoveButtons, useReorder } from "@/components/admin/useReorder";
import { api, errorMessage, uploadWithProgress } from "@/lib/api";
import { crApiPath } from "@/lib/cr";
import { cn } from "@/lib/cn";
import { departmentLabel } from "@/lib/portal";
import {
 RESULT_DEPARTMENT_LABELS,
 RESULT_DEPARTMENT_OPTIONS,
 resultDepartmentLabel,
} from "@/lib/results";
import type { AdminCohort } from "@/types/admin";
import type { CrCohort } from "@/types/cr";
import type {
 ResultDepartment,
 TopResult,
 TopResultEntryType,
 TopResultVisibility,
 TopResultsResponse,
} from "@/types/results";

type Mode = "admin" | "cr";
type VisibilityFilter = "all" | "public" | "students" | "hidden";

interface ResultForm {
 entryType: TopResultEntryType;
 studentName: string;
 title: string;
 department: string;
 cohortId: string;
 levelTerm: string;
 rankLabel: string;
 gpa: string;
 note: string;
 visibility: TopResultVisibility;
 isActive: boolean;
}

function newForm(cohorts: AdminCohort[]): ResultForm {
 const active = cohorts.filter((cohort) => cohort.isActive);
 const first = active.find((cohort) => cohort.department === "YARN") ?? active[0] ?? null;
 return {
  entryType: "STUDENT",
  studentName: "",
  title: "",
  department: first?.department ?? "YARN",
  cohortId: first?.id ?? "",
  levelTerm: "",
  rankLabel: "",
  gpa: "",
  note: "",
  visibility: "PUBLIC",
  isActive: true,
 };
}

function formFromItem(item: TopResult): ResultForm {
 return {
  entryType: item.entryType,
  studentName: item.studentName,
  title: item.title,
  department: item.department,
  cohortId: item.cohortId ?? "",
  levelTerm: item.levelTerm,
  rankLabel: item.rankLabel,
  gpa: item.gpa,
  note: item.note,
  visibility: item.visibility,
  isActive: item.isActive,
 };
}

function resultLabel(item: Pick<TopResult, "entryType" | "studentName" | "title">): string {
 return item.entryType === "STUDENT" ? item.studentName || "Top Student" : item.title || "Result Card";
}

function visibilityBadge(item: TopResult): { label: string; tone: string } {
 if (!item.isActive) return { label: "Hidden", tone: "bg-surface text-ink-muted" };
 if (item.visibility === "STUDENTS_ONLY") {
  return { label: "Students Only", tone: "bg-amber-50 text-amber-800" };
 }
 return { label: "Shown on Website", tone: "bg-emerald-50 text-emerald-800" };
}

function ResultPhoto({
 url,
 alt,
 className,
}: {
 url: string;
 alt: string;
 className?: string;
}) {
 // Admin thumbnails use plain img with Cloudinary delivery variants.
 // eslint-disable-next-line @next/next/no-img-element
 return <img src={url} alt={alt} className={cn("h-full w-full", className)} />;
}

export function TopResultsManager({ mode }: { mode: Mode }) {
 const { toast } = useToast();
 const isAdmin = mode === "admin";
 const [items, setItems] = useState<TopResult[]>([]);
 const [cohorts, setCohorts] = useState<AdminCohort[]>([]);
 const [lockedCohort, setLockedCohort] = useState<CrCohort | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [filterDepartment, setFilterDepartment] = useState<"ALL" | ResultDepartment>("ALL");
 const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>("all");

 const [editor, setEditor] = useState<{ mode: "new" } | { mode: "edit"; item: TopResult } | null>(null);
 const [form, setForm] = useState<ResultForm | null>(null);
 const [photoAlt, setPhotoAlt] = useState("");
 const [saving, setSaving] = useState(false);
 const [modalError, setModalError] = useState<string | null>(null);
 const [deleteTarget, setDeleteTarget] = useState<TopResult | null>(null);
 const [deleting, setDeleting] = useState(false);

 const endpoint = (suffix = "") =>
  isAdmin ? `/admin/top-results${suffix}` : crApiPath(`/cr/top-results${suffix}`);

 const load = useCallback(async () => {
  try {
   if (isAdmin) {
    const [resultsResponse, cohortsResponse] = await Promise.all([
     api.get<TopResultsResponse>("/admin/top-results"),
     api.get<{ items: AdminCohort[] }>("/admin/cohorts"),
    ]);
    setCohorts(cohortsResponse.items ?? []);
    setItems(resultsResponse.items ?? []);
    setLockedCohort(null);
   } else {
    const response = await api.get<{ cohort: CrCohort; items: TopResult[] }>(
     crApiPath("/cr/top-results"),
    );
    setLockedCohort(response.cohort);
    setItems(response.items ?? []);
   }
   setError(null);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setLoading(false);
  }
 }, [isAdmin]);

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   await load();
  })();
  return () => {
   active = false;
  };
 }, [load]);

 const reorder = useReorder<TopResult>({
  items,
  setItems,
  getId: (item) => item.id,
  persist: async (orderedIds) => {
   if (!isAdmin) return;
   const response = await api.patch<{ items: TopResult[] }>("/admin/top-results/reorder", {
    orderedIds,
   });
   setItems(response.items);
  },
  onError: (message) => {
   if (message) toast(message, "error");
  },
 });

 const filteredItems = useMemo(() => {
  return items.filter((item) => {
   if (filterDepartment !== "ALL" && item.department !== filterDepartment) return false;
   if (!isAdmin || visibilityFilter === "all") return true;
   if (visibilityFilter === "hidden") return !item.isActive;
   if (visibilityFilter === "public") {
    return item.isActive && item.visibility === "PUBLIC";
   }
   return item.isActive && item.visibility === "STUDENTS_ONLY";
  });
 }, [items, filterDepartment, visibilityFilter, isAdmin]);

 const canReorder = isAdmin && filterDepartment === "ALL" && visibilityFilter === "all";

 function openNew() {
  setModalError(null);
  setPhotoAlt("");
  setForm(newForm(cohorts));
  setEditor({ mode: "new" });
 }

 function openEdit(item: TopResult) {
  setModalError(null);
  setPhotoAlt(item.photo?.altText ?? "");
  setForm(formFromItem(item));
  setEditor({ mode: "edit", item });
 }

 function replaceItem(updated: TopResult) {
  setItems((previous) =>
   previous.map((item) => (item.id === updated.id ? updated : item)),
  );
 }

 function updateForm<K extends keyof ResultForm>(key: K, value: ResultForm[K]) {
  setForm((previous) => (previous ? { ...previous, [key]: value } : previous));
  setModalError(null);
 }

 function changeDepartment(value: string) {
  if (!form) return;
  const first = cohorts.find((cohort) => cohort.isActive && cohort.department === value);
  setForm({ ...form, department: value, cohortId: first?.id ?? "" });
  setModalError(null);
 }

 async function saveResult(event: FormEvent) {
  event.preventDefault();
  if (!form || !editor || saving) return;
  setModalError(null);
  if (form.entryType === "STUDENT" && !form.studentName.trim()) {
   setModalError("Add the student's name.");
   return;
  }
  if (form.entryType === "RESULT_CARD" && !form.title.trim()) {
   setModalError("Add a title for the result card.");
   return;
  }
  if (!form.levelTerm.trim()) {
   setModalError("Add the level and term, for example L-1 T-1.");
   return;
  }
  const gpaValue = form.gpa.trim();
  if (gpaValue && (!/^\d+(\.\d+)?$/.test(gpaValue) || Number(gpaValue) > 4)) {
   setModalError("Enter a GPA between 0.00 and 4.00, or leave it blank.");
   return;
  }
  if (isAdmin && !form.department) {
   setModalError("Choose a department.");
   return;
  }

  setSaving(true);
  try {
   const shared = {
    entryType: form.entryType,
    studentName: form.studentName.trim(),
    title: form.title.trim(),
    levelTerm: form.levelTerm.trim(),
    rankLabel: form.rankLabel.trim(),
    gpa: gpaValue,
    note: form.note.trim(),
    visibility: form.visibility,
   };
   const payload = isAdmin
    ? {
       ...shared,
       department: form.department,
       cohortId: form.cohortId || null,
       isActive: form.isActive,
      }
    : shared;

   if (editor.mode === "edit") {
    const response = await api.patch<{ item: TopResult }>(endpoint(`/${editor.item.id}`), payload);
    replaceItem(response.item);
    setEditor({ mode: "edit", item: response.item });
    setForm(formFromItem(response.item));
    toast("Top result saved.", "success");
   } else {
    const response = await api.post<{ item: TopResult }>(endpoint(), payload);
    setItems((previous) => [...previous, response.item]);
    setEditor({ mode: "edit", item: response.item });
    setForm(formFromItem(response.item));
    setPhotoAlt("");
    toast("Saved. You can now add a photo or result card below.", "success");
   }
  } catch (cause) {
   setModalError(errorMessage(cause));
  } finally {
   setSaving(false);
  }
 }

 async function uploadPhoto(file: File, helpers: UploadHelpers) {
  if (!editor || editor.mode !== "edit") return;
  const formData = new FormData();
  formData.append("image", file);
  if (photoAlt.trim()) formData.append("altText", photoAlt.trim());
  const response = await uploadWithProgress<{ item: TopResult }>(
   endpoint(`/${editor.item.id}/photo`),
   formData,
   helpers.onProgress,
  );
  replaceItem(response.item);
  setEditor({ mode: "edit", item: response.item });
  setPhotoAlt(response.item.photo?.altText ?? "");
  toast("Photo or result card updated. The old image was removed.", "success");
 }

 async function deletePhoto() {
  if (!editor || editor.mode !== "edit") return;
  const response = await api.del<{ item: TopResult }>(endpoint(`/${editor.item.id}/photo`));
  replaceItem(response.item);
  setEditor({ mode: "edit", item: response.item });
  setPhotoAlt("");
  toast("Photo or result card removed.", "success");
 }

 async function quickToggleActive(item: TopResult) {
  if (!isAdmin) return;
  try {
   const response = await api.patch<{ item: TopResult }>(endpoint(`/${item.id}`), {
    isActive: !item.isActive,
   });
   replaceItem(response.item);
   toast(response.item.isActive ? "Now visible according to its visibility setting." : "Hidden from both website and student portal.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  }
 }

 async function confirmDelete() {
  if (!deleteTarget) return;
  setDeleting(true);
  try {
   await api.del(endpoint(`/${deleteTarget.id}`));
   setItems((previous) => previous.filter((item) => item.id !== deleteTarget.id));
   if (editor?.mode === "edit" && editor.item.id === deleteTarget.id) {
    setEditor(null);
    setForm(null);
   }
   setDeleteTarget(null);
   toast("Top result deleted.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setDeleteTarget(null);
  } finally {
   setDeleting(false);
  }
 }

 const activeCohorts = cohorts.filter((cohort) => cohort.isActive);
 const batchOptions = form
  ? activeCohorts.filter((cohort) => cohort.department === form.department)
  : [];

 if (editor && form) {
  const isEditing = editor.mode === "edit";
  const current = isEditing ? editor.item : null;
  return (
   <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div>
      <button
       type="button"
       onClick={() => {
        setEditor(null);
        setForm(null);
        setModalError(null);
       }}
       className="text-[13px] font-medium text-ink-secondary hover:text-ink"
      >
       ← Back to Top Results
      </button>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">
       {isEditing ? "Edit Top Result" : "Post a Top Result"}
      </h1>
     </div>
     <Button type="submit" form="top-result-form" variant="primary" disabled={saving}>
      {saving ? "Saving..." : isEditing ? "Save Changes" : "Save & Continue"}
     </Button>
    </div>

    <form id="top-result-form" onSubmit={saveResult} className="space-y-5">
     {modalError ? <Notice tone="error">{modalError}</Notice> : null}

     <section className="border border-hairline bg-canvas p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-ink">
       Result Details
      </h2>
      <p className="mt-1 max-w-[70ch] text-xs leading-5 text-ink-muted">
       Only post a student&apos;s name, photo, or GPA with their permission.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
       <SelectField
        label="Post Type"
        value={form.entryType}
        onChange={(e) => updateForm("entryType", e.target.value as TopResultEntryType)}
       >
        <option value="STUDENT">Single Top Student</option>
        <option value="RESULT_CARD">Result Card / Poster</option>
       </SelectField>

       {form.entryType === "STUDENT" ? (
        <TextField
         label="Student Name"
         value={form.studentName}
         onChange={(e) => updateForm("studentName", e.target.value)}
         maxLength={160}
         placeholder="Example: Ayesha Rahman"
         required
        />
       ) : (
        <TextField
         label="Card Title"
         value={form.title}
         onChange={(e) => updateForm("title", e.target.value)}
         maxLength={160}
         placeholder="Example: Top 3 in Yarn Engineering"
         required
        />
       )}

       {isAdmin ? (
        <>
         <SelectField
          label="Department"
          value={form.department}
          onChange={(e) => changeDepartment(e.target.value)}
         >
          {(Object.keys(RESULT_DEPARTMENT_LABELS) as ResultDepartment[]).map((dept) => (
           <option key={dept} value={dept}>
            {RESULT_DEPARTMENT_LABELS[dept]}
           </option>
          ))}
         </SelectField>
         <SelectField
          label="Batch"
          value={form.cohortId}
          onChange={(e) => updateForm("cohortId", e.target.value)}
          hint="Choose a batch so the result shows that department and batch. Leave as All Batches for a department-wide result."
         >
          <option value="">All Batches (Department only)</option>
          {batchOptions.map((cohort) => (
           <option key={cohort.id} value={cohort.id}>
            {cohort.batchLabel} — {cohort.activeLevelTerm || "level/term not set"}
           </option>
          ))}
         </SelectField>
        </>
       ) : (
        <div className="sm:col-span-2 rounded-lg border border-hairline bg-surface px-4 py-3 text-sm">
         <p className="text-xs text-ink-muted">Department &amp; Batch</p>
         <p className="mt-1 font-medium text-ink">
          {lockedCohort
           ? `${departmentLabel(lockedCohort.department)} — ${lockedCohort.batchLabel}`
           : "Your batch"}
         </p>
        </div>
       )}

       <TextField
        label="Level & Term"
        value={form.levelTerm}
        onChange={(e) => updateForm("levelTerm", e.target.value)}
        maxLength={40}
        placeholder="Example: L-1 T-1"
        required
       />
       <TextField
        label="Position / Rank (optional)"
        value={form.rankLabel}
        onChange={(e) => updateForm("rankLabel", e.target.value)}
        maxLength={40}
        placeholder="Example: 1st"
       />
       <TextField
        label="GPA / CGPA (optional)"
        value={form.gpa}
        onChange={(e) => updateForm("gpa", e.target.value)}
        maxLength={5}
        placeholder="Example: 3.85"
        hint="Use a number from 0.00 to 4.00, or leave blank."
       />
       <SelectField
        label="Who Can See This"
        value={form.visibility}
        onChange={(e) => updateForm("visibility", e.target.value as TopResultVisibility)}
       >
        <option value="PUBLIC">Everyone on Website</option>
        <option value="STUDENTS_ONLY">Approved Students Only</option>
       </SelectField>
       {isAdmin ? (
        <CheckboxField
         label="Show on Website and Student Portal"
         hint="Uncheck to hide this result without deleting it."
         checked={form.isActive}
         onChange={(e) => updateForm("isActive", e.target.checked)}
         className="sm:col-span-2"
        />
       ) : null}
      </div>
      <TextAreaField
       className="mt-4"
       label="Short Note (optional)"
       rows={2}
       value={form.note}
       onChange={(e) => updateForm("note", e.target.value)}
       maxLength={1000}
       placeholder="Example: Congratulations on a great semester result."
      />
     </section>

     <section className="border border-hairline bg-canvas p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-ink">
       {form.entryType === "RESULT_CARD" ? "Result Card Image" : "Photo or Result Card Image"}
      </h2>
      <p className="mt-1 max-w-[70ch] text-xs leading-5 text-ink-muted">
       {form.entryType === "RESULT_CARD"
        ? "Upload the ready-made result card or poster image. It appears as the main card image on the website."
        : "Optionally upload a student portrait. You can also upload a ready-made result card/poster instead."}
      </p>
      {current ? (
       <div className="mt-4">
        <ImageUploader
         previewUrl={current.photo?.urls.card ?? null}
         previewAlt={current.photo?.altText || resultLabel(current)}
         altText={photoAlt}
         onAltTextChange={setPhotoAlt}
         altTextLabel="Describe the Photo or Result Card"
         uploadLabel={form.entryType === "RESULT_CARD" ? "Choose Result Card Image" : "Choose Photo"}
         replaceLabel="Replace Image"
         deleteLabel="Delete Image"
         onUpload={async (files, helpers) => {
          const [file] = files;
          if (file) await uploadPhoto(file, helpers);
         }}
         onReplace={uploadPhoto}
         onDelete={deletePhoto}
        />
       </div>
      ) : (
       <div className="mt-4 border border-dashed border-line-strong bg-canvas-alt px-4 py-6 text-center">
        <p className="text-sm font-medium text-ink">Save this result once to add a photo or result card</p>
        <p className="mt-1 text-xs leading-5 text-ink-muted">
         Click <strong>Save &amp; Continue</strong> above. The image upload box will then appear right here.
        </p>
       </div>
      )}
     </section>

     <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
      <div className="flex flex-wrap items-center gap-2">
       <Button
        variant="secondary"
        onClick={() => {
         setEditor(null);
         setForm(null);
         setModalError(null);
        }}
       >
        ← Back to Top Results
       </Button>
       {current ? (
        <Button variant="danger" disabled={deleting} onClick={() => setDeleteTarget(current)}>
         Delete Top Result
        </Button>
       ) : null}
      </div>
      <Button type="submit" variant="primary" disabled={saving}>
       {saving ? "Saving..." : isEditing ? "Save Changes" : "Save & Continue"}
      </Button>
     </div>
    </form>

    {current ? (
     <ConfirmDialog
      open={deleteTarget?.id === current.id}
      title="Delete this top result?"
      message={`"${resultLabel(current)}" and its uploaded image will be permanently deleted. This can't be undone.`}
      confirmLabel="Delete Top Result"
      busy={deleting}
      onCancel={() => {
       if (!deleting) setDeleteTarget(null);
      }}
      onConfirm={() => void confirmDelete()}
     />
    ) : null}
   </div>
  );
 }

 return (
  <div className="space-y-5">
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <p className={MICRO_LABEL}>Academics</p>
     <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">
      Top Results
     </h1>
     <p className="mt-1 max-w-[72ch] text-[13px] leading-6 text-ink-secondary">
      {isAdmin
       ? "Post top students or result cards for any department and batch. Choose whether each result appears on the public website or only for approved students."
       : "Post top results for your own department and batch. Choose whether each result appears on the public website or only for approved students."}
     </p>
    </div>
    <Button variant="primary" onClick={openNew}>
     + Post Top Result
    </Button>
   </div>

   {!isAdmin && lockedCohort ? (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-2 border border-hairline bg-canvas px-4 py-3 text-sm">
     <p>
      <span className="text-ink-muted">Department:</span>{" "}
      <span className="font-medium text-ink">{departmentLabel(lockedCohort.department)}</span>
     </p>
     <p>
      <span className="text-ink-muted">Batch:</span>{" "}
      <span className="font-medium text-ink">{lockedCohort.batchLabel}</span>
     </p>
     <p className="text-xs text-ink-muted">Locked to your own batch.</p>
    </div>
   ) : null}

   {isAdmin ? (
    <div className="grid gap-3 border border-hairline bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
     <SelectField
      label="Department"
      value={filterDepartment}
      onChange={(e) => setFilterDepartment(e.target.value as "ALL" | ResultDepartment)}
     >
      {RESULT_DEPARTMENT_OPTIONS.map((option) => (
       <option key={option.value} value={option.value}>
        {option.label}
       </option>
      ))}
     </SelectField>
     <SelectField
      label="Visibility"
      value={visibilityFilter}
      onChange={(e) => setVisibilityFilter(e.target.value as VisibilityFilter)}
     >
      <option value="all">All</option>
      <option value="public">Shown on Website</option>
      <option value="students">Students Only</option>
      <option value="hidden">Hidden</option>
     </SelectField>
     <p className="text-xs text-ink-muted lg:col-span-2">
      {canReorder
       ? "Use Move Up / Move Down to change the order shown on the website."
       : "Clear filters to use Move Up / Move Down ordering."}
     </p>
    </div>
   ) : null}

   {error ? <Notice tone="error">{error}</Notice> : null}

   {loading ? (
    <div className="space-y-3" aria-busy="true">
     {[0, 1, 2].map((index) => (
      <div key={index} className="h-28 border border-hairline bg-surface/60" />
     ))}
    </div>
   ) : filteredItems.length === 0 ? (
    <div className="arch-grid border border-hairline px-6 py-14 text-center">
     <p className={MICRO_LABEL}>No top results in this view</p>
     <p className="mx-auto mt-2 max-w-[52ch] text-sm leading-6 text-ink-secondary">
      {items.length === 0
       ? isAdmin
         ? "Post a top student or result card to show standout semester performances."
         : "Post a top student or result card for your batch to celebrate their result."
       : "Try clearing or changing the Department or Visibility filter."}
     </p>
    </div>
   ) : (
    <ul className="space-y-3">
     {filteredItems.map((item) => {
      const badge = visibilityBadge(item);
      const itemIndex = items.findIndex((entry) => entry.id === item.id);
      const meta = [
       resultDepartmentLabel(item.department),
       item.batchLabel.trim(),
       item.levelTerm.trim(),
       item.rankLabel.trim(),
      ]
       .filter(Boolean)
       .join(" — ");
      return (
       <li
        key={item.id}
        className="border border-hairline bg-canvas p-4 sm:p-5"
       >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
         <div className="flex min-w-0 items-start gap-4">
          <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg border border-hairline bg-surface">
           {item.photo ? (
            <ResultPhoto
             url={item.photo.urls.card}
             alt={item.photo.altText || resultLabel(item)}
             className={item.entryType === "RESULT_CARD" ? "object-contain p-1" : "object-cover"}
            />
           ) : (
            <div className="arch-grid flex h-full w-full items-center justify-center text-center text-[10px] font-medium text-ink-muted">
             No image
            </div>
           )}
          </div>
          <div className="min-w-0">
           <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-navy">
             {item.entryType === "STUDENT" ? "Single Top Student" : "Result Card / Poster"}
            </span>
            <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-medium", badge.tone)}>
             {badge.label}
            </span>
            {item.isActive && item.visibility === "STUDENTS_ONLY" ? (
             <span className="text-ink-muted">Approved Students Only</span>
            ) : null}
           </div>
           <h2 className="mt-1.5 font-display text-lg font-semibold leading-snug text-ink">
            {resultLabel(item)}
           </h2>
           {meta ? <p className="mt-0.5 text-[13px] text-ink-secondary">{meta}</p> : null}
           {item.gpa ? (
            <p className="mt-0.5 text-[13px] text-ink-secondary">
             GPA / CGPA: <span className="font-medium tabular-nums text-ink">{item.gpa}</span>
            </p>
           ) : null}
           {item.note ? (
            <p className="mt-1.5 max-w-[80ch] text-[13px] leading-6 text-ink-secondary">
             {item.note}
            </p>
           ) : null}
          </div>
         </div>
         <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isAdmin ? (
           <Button
            variant="secondary"
            size="sm"
            disabled={reorder.busy}
            onClick={() => void quickToggleActive(item)}
           >
            {item.isActive ? "Hide" : "Show"}
           </Button>
          ) : null}
          <Button variant="secondary" size="sm" onClick={() => openEdit(item)}>
           Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => setDeleteTarget(item)}>
           Delete
          </Button>
          {canReorder ? (
           <MoveButtons
            index={itemIndex}
            total={items.length}
            busy={reorder.busy}
            onMove={reorder.move}
            label={resultLabel(item)}
           />
          ) : null}
         </div>
        </div>
       </li>
      );
     })}
    </ul>
   )}

   <ConfirmDialog
    open={deleteTarget !== null && editor === null}
    title="Delete this top result?"
    message={`"${deleteTarget ? resultLabel(deleteTarget) : ""}" and its uploaded image will be permanently deleted. This can't be undone.`}
    confirmLabel="Delete Top Result"
    busy={deleting}
    onCancel={() => {
     if (!deleting) setDeleteTarget(null);
    }}
    onConfirm={() => void confirmDelete()}
   />
  </div>
 );
}
