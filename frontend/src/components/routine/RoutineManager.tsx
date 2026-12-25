"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CinemaModal } from "@/components/admin/CinemaModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DrivePreviewModal } from "@/components/admin/DrivePreviewModal";
import { ImageUploader, type UploadHelpers } from "@/components/admin/ImageUploader";
import { useToast } from "@/components/admin/Toast";
import {
 Button,
 INPUT_CLASS,
 Notice,
 SelectField,
 TextAreaField,
 TextField,
} from "@/components/admin/ui";
import { Lightbox } from "@/components/site/Lightbox";
import { api, errorMessage, uploadWithProgress } from "@/lib/api";
import { cn } from "@/lib/cn";
import { dayOfWeekForDate, dhakaTodayDate } from "@/lib/dhakaTime";
import {
 DAY_LABEL_FULL,
 copyTextToClipboard,
 formatPortalTimeRange,
 shiftDateString,
} from "@/lib/portal";
import {
 CR_SLOT_TYPE_LABEL,
 CR_SLOT_TYPE_OPTIONS,
 crApiPath,
} from "@/lib/cr";
import {
 DAILY_CLASS_STATUS_LABEL,
 DAILY_CLASS_STATUS_OPTIONS,
 DAILY_CLASS_STATUS_TONE,
 DEFAULT_GENERIC_ROUTINE_NOTE,
 GENERIC_ROUTINE_DRIVE_TIP,
 ROUTINE_DAYS,
 SCHEDULE_STATUS_COMPACT_LABEL,
 SCHEDULE_STATUS_LABEL,
 SCHEDULE_STATUS_TONE,
 buildDailyDayCopyText,
 formatDayUpdatedStamp,
 formatPortalDayLong,
} from "@/lib/routine";
import {
 PORTAL_CARD,
 PORTAL_PRIMARY_BUTTON,
 PORTAL_SECONDARY_BUTTON,
 PortalBadge,
 PortalEmpty,
 PortalError,
 PortalLoading,
 PortalPageHeading,
} from "@/components/portal/PortalUi";
import type {
 DailyClassStatus,
 DailyCopyResponse,
 DailyScheduleStatus,
 GenericRoutine,
 GenericRoutineResponse,
 RoutineDayOfWeek,
 RoutineDayView,
 TemplateSlot,
 WeekDaySummary,
} from "@/types/routine";

type RoutineTab = "confirm" | "generic";
type DraftMode = "CONFIRMED" | "OFF_DAY";

interface DraftClass {
 key: string;
 id?: string;
 courseCode: string;
 courseName: string;
 teacherName: string;
 room: string;
 startTime: string;
 endTime: string;
 note: string;
 classStatus: DailyClassStatus;
}

interface ClassFormState {
 courseCode: string;
 courseName: string;
 teacherName: string;
 room: string;
 startTime: string;
 endTime: string;
 note: string;
 classStatus: DailyClassStatus;
}

interface SlotFormState {
 dayOfWeek: RoutineDayOfWeek;
 startTime: string;
 endTime: string;
 courseCode: string;
 courseTitle: string;
 type: TemplateSlot["type"];
 room: string;
 teacher: string;
 note: string;
}

let draftKeyCounter = 0;
function newDraftKey(): string {
 draftKeyCounter += 1;
 return `draft-${Date.now()}-${draftKeyCounter}`;
}

const INITIAL_TODAY = dhakaTodayDate();
const INITIAL_TOMORROW = shiftDateString(INITIAL_TODAY, 1);

function emptyClassForm(): ClassFormState {
 return {
  courseCode: "",
  courseName: "",
  teacherName: "",
  room: "",
  startTime: "09:00",
  endTime: "10:30",
  note: "",
  classStatus: "SCHEDULED",
 };
}

function draftFromClass(item: DraftClass): DraftClass {
 return { ...item, key: item.key || newDraftKey() };
}

function emptySlotForm(dayOfWeek: RoutineDayOfWeek): SlotFormState {
 return {
  dayOfWeek,
  startTime: "09:00",
  endTime: "10:30",
  courseCode: "",
  courseTitle: "",
  type: "THEORY",
  room: "",
  teacher: "",
  note: "",
 };
}

function slotFormFromItem(slot: TemplateSlot): SlotFormState {
 return {
  dayOfWeek: slot.dayOfWeek,
  startTime: slot.startTime,
  endTime: slot.endTime,
  courseCode: slot.courseCode,
  courseTitle: slot.courseTitle,
  type: slot.type,
  room: slot.room,
  teacher: slot.teacher,
  note: slot.note,
 };
}

export function RoutineManager({
 mode,
 cohortId,
 batchPicker,
}: {
 mode: "cr" | "admin";
 cohortId?: string;
 batchPicker?: ReactNode;
}) {
 const { toast } = useToast();
 const [urlReady, setUrlReady] = useState(false);
 const [tab, setTab] = useState<RoutineTab>("confirm");
 const [selectedDate, setSelectedDate] = useState(INITIAL_TOMORROW);
 const [reloadKey, setReloadKey] = useState(0);

 const [day, setDay] = useState<RoutineDayView | null>(null);
 const [dayLoading, setDayLoading] = useState(true);
 const [dayError, setDayError] = useState<string | null>(null);
 const [draftMode, setDraftMode] = useState<DraftMode>("CONFIRMED");
 const [draftClasses, setDraftClasses] = useState<DraftClass[]>([]);
 const [draftOffDayReason, setDraftOffDayReason] = useState("");
 const [draftGeneralNote, setDraftGeneralNote] = useState("");
 const [dirty, setDirty] = useState(false);
 const [saving, setSaving] = useState(false);

 const [classModal, setClassModal] = useState<
  { mode: "add" } | { mode: "edit"; key: string } | null
 >(null);
 const [classForm, setClassForm] = useState<ClassFormState>(emptyClassForm());
 const [classError, setClassError] = useState<string | null>(null);

 const [offDayModalOpen, setOffDayModalOpen] = useState(false);
 const [offDayReasonInput, setOffDayReasonInput] = useState("");

 const [copyModalOpen, setCopyModalOpen] = useState(false);
 const [copySourceType, setCopySourceType] = useState<"date" | "template">("date");
 const [copySourceDate, setCopySourceDate] = useState("");
 const [copyTemplateDay, setCopyTemplateDay] = useState<RoutineDayOfWeek>("SAT");
 const [copyError, setCopyError] = useState<string | null>(null);
 const [copying, setCopying] = useState(false);

 const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
 const [resetting, setResetting] = useState(false);
 const [pendingDate, setPendingDate] = useState<string | null>(null);

 const [generic, setGeneric] = useState<GenericRoutine | null>(null);
 const [genericLoading, setGenericLoading] = useState(true);
 const [genericError, setGenericError] = useState<string | null>(null);
 const [labelInput, setLabelInput] = useState("");
 const [noteInput, setNoteInput] = useState("");
 const [driveInput, setDriveInput] = useState("");
 const [savingDetails, setSavingDetails] = useState(false);
 const [clearingDrive, setClearingDrive] = useState(false);
 const [lightboxOpen, setLightboxOpen] = useState(false);
 const [deleteImageConfirmOpen, setDeleteImageConfirmOpen] = useState(false);
 const [deletingImage, setDeletingImage] = useState(false);
 const [drivePreviewOpen, setDrivePreviewOpen] = useState(false);

 const [templateSlots, setTemplateSlots] = useState<TemplateSlot[]>([]);
 const [templateLoading, setTemplateLoading] = useState(true);
 const [templateError, setTemplateError] = useState<string | null>(null);
 const [showTemplates, setShowTemplates] = useState(false);
 const [slotModal, setSlotModal] = useState<
  { mode: "add"; dayOfWeek: RoutineDayOfWeek } | { mode: "edit"; slot: TemplateSlot } | null
 >(null);
 const [slotForm, setSlotForm] = useState<SlotFormState>(emptySlotForm("SAT"));
 const [slotError, setSlotError] = useState<string | null>(null);
 const [slotBusy, setSlotBusy] = useState(false);
 const [slotDeleteTarget, setSlotDeleteTarget] = useState<TemplateSlot | null>(null);
 const [templateCopyFrom, setTemplateCopyFrom] = useState<RoutineDayOfWeek>("SAT");
 const [templateCopyTo, setTemplateCopyTo] = useState<RoutineDayOfWeek>("SUN");
 const [templateCopying, setTemplateCopying] = useState(false);

 const routineUrl = useCallback(
  (path: string) => {
   if (mode === "admin") {
    return `/admin/routines/${cohortId ?? ""}${path}`;
   }
   return crApiPath(`/cr/routine${path}`);
  },
  [mode, cohortId],
 );

 useEffect(() => {
  void (async () => {
   await Promise.resolve();
   const params = new URLSearchParams(window.location.search);
   const requestedDate = params.get("date") ?? "";
   if (/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
    setSelectedDate(requestedDate);
   }
   if (params.get("tab") === "generic") {
    setTab("generic");
   }
   setUrlReady(true);
  })();
 }, []);

 const applyDayToDraft = useCallback((nextDay: RoutineDayView) => {
  setDay(nextDay);
  setDraftMode(nextDay.status === "OFF_DAY" ? "OFF_DAY" : "CONFIRMED");
  setDraftClasses(
   nextDay.classes.map((item) =>
    draftFromClass({
     key: item.id ? `class-${item.id}` : newDraftKey(),
     id: item.id,
     courseCode: item.courseCode,
     courseName: item.courseName,
     teacherName: item.teacherName,
     room: item.room,
     startTime: item.startTime,
     endTime: item.endTime,
     note: item.note,
     classStatus: item.classStatus,
    }),
   ),
  );
  setDraftOffDayReason(nextDay.offDayReason);
  setDraftGeneralNote(nextDay.generalNote);
  setDirty(false);
 }, []);

 useEffect(() => {
  if (!urlReady) return;
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setDayLoading(true);
   try {
    const response = await api.get<RoutineDayView>(
     routineUrl(`/day?date=${encodeURIComponent(selectedDate)}`),
    );
    if (!active) return;
    applyDayToDraft(response);
    setDayError(null);
   } catch (cause) {
    if (!active) return;
    setDayError(errorMessage(cause));
   } finally {
    if (active) setDayLoading(false);
   }
  })();
  return () => {
   active = false;
  };
 }, [urlReady, selectedDate, routineUrl, applyDayToDraft, reloadKey]);

 useEffect(() => {
  if (!urlReady) return;
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setGenericLoading(true);
   try {
    const response = await api.get<GenericRoutineResponse>(routineUrl("/generic"));
    if (!active) return;
    setGeneric(response.genericRoutine);
    setLabelInput(response.genericRoutine.label);
    setNoteInput(response.genericRoutine.note);
    setDriveInput(response.genericRoutine.driveUrl ?? "");
    setGenericError(null);
   } catch (cause) {
    if (!active) return;
    setGenericError(errorMessage(cause));
   } finally {
    if (active) setGenericLoading(false);
   }
  })();
  return () => {
   active = false;
  };
 }, [urlReady, routineUrl]);

 const loadTemplateSlots = useCallback(async () => {
  try {
   const response = await api.get<{
    slots?: TemplateSlot[];
    regularSlots?: TemplateSlot[];
   }>(routineUrl(""));
   return { slots: response.slots ?? response.regularSlots ?? [], error: null as string | null };
  } catch (cause) {
   return { slots: [] as TemplateSlot[], error: errorMessage(cause) };
  }
 }, [routineUrl]);

 useEffect(() => {
  if (!urlReady) return;
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setTemplateLoading(true);
   const result = await loadTemplateSlots();
   if (!active) return;
   if (result.error) {
    setTemplateError(result.error);
   } else {
    setTemplateSlots(result.slots);
    setTemplateError(null);
   }
   setTemplateLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [urlReady, loadTemplateSlots]);

 function syncUrl(nextDate: string, nextTab: RoutineTab) {
  const params = new URLSearchParams(window.location.search);
  params.set("date", nextDate);
  if (nextTab === "generic") params.set("tab", "generic");
  else params.delete("tab");
  const query = params.toString();
  window.history.replaceState(
   null,
   "",
   `${window.location.pathname}${query ? `?${query}` : ""}`,
  );
 }

 function selectTab(nextTab: RoutineTab) {
  setTab(nextTab);
  syncUrl(selectedDate, nextTab);
 }

 function chooseDate(nextDate: string) {
  if (!nextDate || nextDate === selectedDate) return;
  if (dirty) {
   setPendingDate(nextDate);
   return;
  }
  setSelectedDate(nextDate);
  syncUrl(nextDate, tab);
 }

 function confirmDiscardDateSwitch() {
  if (!pendingDate || !pendingDate) return;
  const next = pendingDate;
  setPendingDate(null);
  setSelectedDate(next);
  syncUrl(next, tab);
 }

 async function copyWhatsApp() {
  if (!day) return;
  const status: DailyScheduleStatus =
   !dirty && day.status === "NOT_CONFIRMED" ? "NOT_CONFIRMED" : draftMode;
  const text = buildDailyDayCopyText({
   cohort: day.cohort,
   date: selectedDate,
   status,
   classes: draftClasses,
   offDayReason: draftOffDayReason,
   generalNote: draftGeneralNote,
   publishedAt: dirty ? null : day.publishedAt,
   updatedAt: dirty ? new Date().toISOString() : day.publishedAt,
   updatedByName: day.updatedByName,
   updatedByRole: day.updatedByRole ?? (mode === "admin" ? "ADMIN" : "CR"),
  });
  const copied = await copyTextToClipboard(text);
  toast(
   copied
    ? "Copied. You can now paste it into WhatsApp or Messenger."
    : "Your browser blocked copying. Please try again.",
   copied ? "success" : "error",
  );
 }

 /* --------------------------- Confirm Classes tab --------------------------- */

 function openAddClass() {
  setClassForm(emptyClassForm());
  setClassError(null);
  setClassModal({ mode: "add" });
 }

 function openEditClass(item: DraftClass) {
  setClassForm({
   courseCode: item.courseCode,
   courseName: item.courseName,
   teacherName: item.teacherName,
   room: item.room,
   startTime: item.startTime,
   endTime: item.endTime,
   note: item.note,
   classStatus: item.classStatus,
  });
  setClassError(null);
  setClassModal({ mode: "edit", key: item.key });
 }

 function submitClassForm(event: FormEvent) {
  event.preventDefault();
  if (!classModal) return;
  if (!classForm.courseName.trim()) {
   setClassError("Add the course name.");
   return;
  }
  if (!classForm.startTime || !classForm.endTime) {
   setClassError("Add both a start time and an end time.");
   return;
  }
  if (classForm.endTime <= classForm.startTime) {
   setClassError("End time must be later than start time.");
   return;
  }
  if (classModal.mode === "edit") {
   setDraftClasses((previous) =>
    previous.map((item) =>
     item.key === classModal.key
      ? {
         ...item,
         courseCode: classForm.courseCode.trim(),
         courseName: classForm.courseName.trim(),
         teacherName: classForm.teacherName.trim(),
         room: classForm.room.trim(),
         startTime: classForm.startTime,
         endTime: classForm.endTime,
         note: classForm.note.trim(),
         classStatus: classForm.classStatus,
        }
      : item,
    ),
   );
  } else {
   setDraftClasses((previous) => [
    ...previous,
    {
     key: newDraftKey(),
     courseCode: classForm.courseCode.trim(),
     courseName: classForm.courseName.trim(),
     teacherName: classForm.teacherName.trim(),
     room: classForm.room.trim(),
     startTime: classForm.startTime,
     endTime: classForm.endTime,
     note: classForm.note.trim(),
     classStatus: classForm.classStatus,
    },
   ]);
  }
  setDraftMode("CONFIRMED");
  setDirty(true);
  setClassModal(null);
 }

 function removeDraftClass(key: string) {
  setDraftClasses((previous) => previous.filter((item) => item.key !== key));
  setDirty(true);
 }

 function openOffDayModal() {
  setOffDayReasonInput(draftMode === "OFF_DAY" ? draftOffDayReason : "");
  setOffDayModalOpen(true);
 }

 function submitOffDayModal(event: FormEvent) {
  event.preventDefault();
  setDraftMode("OFF_DAY");
  setDraftOffDayReason(offDayReasonInput.trim());
  setDirty(true);
  setOffDayModalOpen(false);
 }

 function openCopyModal() {
  const previousDate = shiftDateString(selectedDate, -1);
  setCopySourceType("date");
  setCopySourceDate(previousDate);
  setCopyTemplateDay(dayOfWeekForDate(selectedDate));
  setCopyError(null);
  setCopyModalOpen(true);
 }

 async function submitCopy(event: FormEvent) {
  event.preventDefault();
  if (copying) return;
  if (copySourceType === "date" && !copySourceDate) {
   setCopyError("Choose the confirmed date to copy from.");
   return;
  }
  if (copySourceType === "template" && templateSlotsForDay(copyTemplateDay).length === 0) {
   setCopyError("No saved template classes exist for that day yet.");
   return;
  }
  setCopying(true);
  setCopyError(null);
  try {
   const response = await api.post<DailyCopyResponse>(routineUrl("/day/copy"), {
    targetDate: selectedDate,
    source: copySourceType,
    ...(copySourceType === "date"
     ? { sourceDate: copySourceDate }
     : { dayOfWeek: copyTemplateDay }),
   });
   setDraftClasses(
    response.classes.map((item) =>
     draftFromClass({
      key: newDraftKey(),
      courseCode: item.courseCode,
      courseName: item.courseName,
      teacherName: item.teacherName,
      room: item.room,
      startTime: item.startTime,
      endTime: item.endTime,
      note: item.note,
      classStatus: item.classStatus,
     }),
    ),
   );
   if (response.generalNote.trim()) setDraftGeneralNote(response.generalNote);
   setDraftMode("CONFIRMED");
   setDirty(true);
   setCopyModalOpen(false);
   toast(
    `Copied ${response.classes.length} class${response.classes.length === 1 ? "" : "es"}. Click Save & Publish for Students to post them.`,
    "success",
   );
  } catch (cause) {
   setCopyError(errorMessage(cause));
  } finally {
   setCopying(false);
  }
 }

 async function saveAndPublish() {
  if (saving) return;
  if (draftMode === "CONFIRMED" && draftClasses.length === 0) {
   toast("Add at least one class, or mark the day as an Off Day.", "error");
   return;
  }
  setSaving(true);
  try {
   const response = await api.put<RoutineDayView>(routineUrl("/day"), {
    date: selectedDate,
    status: draftMode,
    offDayReason: draftMode === "OFF_DAY" ? draftOffDayReason.trim() : "",
    generalNote: draftGeneralNote.trim(),
    classes:
     draftMode === "OFF_DAY"
      ? []
      : draftClasses.map((item) => ({
         ...(item.id ? { id: item.id } : {}),
         courseCode: item.courseCode.trim(),
         courseName: item.courseName.trim(),
         teacherName: item.teacherName.trim(),
         room: item.room.trim(),
         startTime: item.startTime,
         endTime: item.endTime,
         note: item.note.trim(),
         classStatus: item.classStatus,
        })),
   });
   applyDayToDraft(response);
   setDayError(null);
   toast("Schedule posted for students.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSaving(false);
  }
 }

 async function confirmResetDay() {
  if (resetting) return;
  setResetting(true);
  try {
   const response = await api.del<RoutineDayView>(
    routineUrl(`/day?date=${encodeURIComponent(selectedDate)}`),
   );
   applyDayToDraft(response);
   setResetConfirmOpen(false);
   toast("Date reset to Not Confirmed.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setResetting(false);
  }
 }

 /* ----------------------- Official / Generic tab --------------------------- */

 function templateSlotsForDay(dayCode: RoutineDayOfWeek): TemplateSlot[] {
  return templateSlots
   .filter((slot) => slot.dayOfWeek === dayCode)
   .sort((a, b) => a.startTime.localeCompare(b.startTime));
 }

 async function saveReferenceDetails(event: FormEvent) {
  event.preventDefault();
  if (savingDetails) return;
  setSavingDetails(true);
  try {
   const response = await api.patch<GenericRoutineResponse>(routineUrl("/generic"), {
    label: labelInput.trim(),
    note: noteInput.trim(),
    driveUrl: driveInput.trim() || null,
   });
   setGeneric(response.genericRoutine);
   setLabelInput(response.genericRoutine.label);
   setNoteInput(response.genericRoutine.note);
   setDriveInput(response.genericRoutine.driveUrl ?? "");
   toast("Reference details saved.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSavingDetails(false);
  }
 }

 async function uploadRoutinePhoto(file: File, helpers: UploadHelpers) {
  const form = new FormData();
  form.append("image", file);
  const response = await uploadWithProgress<GenericRoutineResponse>(
   routineUrl("/generic/image"),
   form,
   helpers.onProgress,
   "POST",
  );
  setGeneric(response.genericRoutine);
  setLabelInput(response.genericRoutine.label);
  setNoteInput(response.genericRoutine.note);
  setDriveInput(response.genericRoutine.driveUrl ?? "");
  toast("Official routine photo saved.", "success");
 }

 async function confirmDeleteRoutinePhoto() {
  if (deletingImage) return;
  setDeletingImage(true);
  try {
   const response = await api.del<GenericRoutineResponse>(
    routineUrl("/generic/image"),
   );
   setGeneric(response.genericRoutine);
   setDeleteImageConfirmOpen(false);
   setLightboxOpen(false);
   toast("Routine photo deleted.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setDeletingImage(false);
  }
 }

 async function clearDriveLink() {
  if (clearingDrive) return;
  setClearingDrive(true);
  try {
   const response = await api.patch<GenericRoutineResponse>(routineUrl("/generic"), {
    driveUrl: null,
   });
   setGeneric(response.genericRoutine);
   setDriveInput(response.genericRoutine.driveUrl ?? "");
   setDrivePreviewOpen(false);
   toast("Drive link removed.", "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setClearingDrive(false);
  }
 }

 /* --------------------- Optional reusable template slots ------------------- */

 async function reloadTemplates() {
  const result = await loadTemplateSlots();
  if (result.error) {
   setTemplateError(result.error);
  } else {
   setTemplateSlots(result.slots);
   setTemplateError(null);
  }
 }

 function openAddSlot(dayCode: RoutineDayOfWeek = dayOfWeekForDate(selectedDate)) {
  setSlotForm(emptySlotForm(dayCode));
  setSlotError(null);
  setSlotModal({ mode: "add", dayOfWeek: dayCode });
 }

 function openEditSlot(slot: TemplateSlot) {
  setSlotForm(slotFormFromItem(slot));
  setSlotError(null);
  setSlotModal({ mode: "edit", slot });
 }

 async function submitSlotForm(event: FormEvent) {
  event.preventDefault();
  if (!slotModal || slotBusy) return;
  setSlotError(null);
  if (!slotForm.courseCode.trim() || !slotForm.courseTitle.trim()) {
   setSlotError("Add both the course code and course name.");
   return;
  }
  if (!slotForm.startTime || !slotForm.endTime) {
   setSlotError("Add both a start time and an end time.");
   return;
  }
  if (slotForm.endTime <= slotForm.startTime) {
   setSlotError("End time must be later than start time.");
   return;
  }
  setSlotBusy(true);
  try {
   const payload = {
    dayOfWeek: slotForm.dayOfWeek,
    startTime: slotForm.startTime,
    endTime: slotForm.endTime,
    courseCode: slotForm.courseCode.trim(),
    courseTitle: slotForm.courseTitle.trim(),
    type: slotForm.type,
    room: slotForm.room.trim(),
    teacher: slotForm.teacher.trim(),
    note: slotForm.note.trim(),
   };
   if (slotModal.mode === "edit") {
    await api.patch(routineUrl(`/slots/${slotModal.slot.id}`), payload);
    toast("Template class updated.", "success");
   } else {
    await api.post(routineUrl("/slots"), payload);
    toast("Template class added.", "success");
   }
   setSlotModal(null);
   await reloadTemplates();
  } catch (cause) {
   setSlotError(errorMessage(cause));
  } finally {
   setSlotBusy(false);
  }
 }

 async function confirmDeleteSlot() {
  if (!slotDeleteTarget || slotBusy) return;
  setSlotBusy(true);
  try {
   await api.del(routineUrl(`/slots/${slotDeleteTarget.id}`));
   toast("Template class deleted.", "success");
   setSlotDeleteTarget(null);
   await reloadTemplates();
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setSlotDeleteTarget(null);
  } finally {
   setSlotBusy(false);
  }
 }

 async function copyTemplateDaySlots() {
  if (templateCopying) return;
  if (templateCopyFrom === templateCopyTo) {
   toast("Choose two different days to copy template classes.", "error");
   return;
  }
  setTemplateCopying(true);
  try {
   const response = await api.post<{ copied: number }>(
    routineUrl("/slots/copy-day"),
    { sourceDay: templateCopyFrom, targetDay: templateCopyTo },
   );
   toast(
    response.copied > 0
     ? `Copied ${response.copied} template class${response.copied === 1 ? "" : "es"} to ${DAY_LABEL_FULL[templateCopyTo]}.`
     : `No new template classes to copy to ${DAY_LABEL_FULL[templateCopyTo]}.`,
    "success",
   );
   await reloadTemplates();
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setTemplateCopying(false);
  }
 }

 if (!urlReady || (dayLoading && !day && !dayError)) {
  return <PortalLoading label="Loading the class routine" />;
 }

 if (dayError && !day) {
  return (
   <PortalError
    message={dayError}
    onRetry={() => setReloadKey((key) => key + 1)}
   />
  );
 }

 const sortedDraftClasses = [...draftClasses].sort(
  (a, b) => a.startTime.localeCompare(b.startTime) || a.courseName.localeCompare(b.courseName),
 );
 const todayDate = day?.todayDate ?? INITIAL_TODAY;
 const tomorrowDate = day?.tomorrowDate ?? INITIAL_TOMORROW;
 const drivePreviewReady =
  Boolean(generic?.driveLink) &&
  driveInput.trim() === (generic?.driveUrl ?? "").trim() &&
  driveInput.trim() !== "";
 const templateDayOptions = ROUTINE_DAYS;

 return (
  <div className="space-y-5">
   <PortalPageHeading
    title="Class Routine"
    description="Confirm each day's real classes before night so students see tomorrow's schedule, and keep the official routine photo for reference."
    actions={batchPicker}
   />

   {dayError ? <Notice tone="error">{dayError}</Notice> : null}

   <div
    role="tablist"
    aria-label="Routine sections"
    className="flex flex-wrap gap-1 border-b border-hairline"
   >
    {(
     [
      { value: "confirm", label: "Confirm Classes" },
      { value: "generic", label: "Official / Generic Routine" },
     ] as const
    ).map((item) => (
     <button
      key={item.value}
      type="button"
      role="tab"
      aria-selected={tab === item.value}
      onClick={() => selectTab(item.value)}
      className={cn(
       "border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition-colors",
       tab === item.value
        ? "border-navy text-navy"
        : "border-transparent text-ink-muted hover:text-navy",
      )}
     >
      {item.label}
     </button>
    ))}
   </div>

   {tab === "confirm" ? (
    <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
     <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
       <p className="text-sm font-medium text-ink-muted">Nightly Confirmation</p>
       <h2 className="mt-1 font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-2xl">
        {formatPortalDayLong(selectedDate)}
       </h2>
       <div className="mt-2 flex flex-wrap items-center gap-2">
        <PortalBadge
         label={
          day
           ? SCHEDULE_STATUS_LABEL[day.status] ?? "Not Confirmed Yet"
           : "Not Confirmed Yet"
         }
         tone={
          day
           ? SCHEDULE_STATUS_TONE[day.status] ?? "bg-surface text-ink-muted"
           : "bg-surface text-ink-muted"
         }
        />
        {day?.publishedAt ? (
         <span className="text-xs tabular-nums text-ink-muted">
          {formatDayUpdatedStamp(
           day.publishedAt,
           day.updatedByName,
           day.updatedByRole,
          )}
         </span>
        ) : null}
       </div>
      </div>
      <div className="flex flex-wrap items-end gap-2">
       <button
        type="button"
        onClick={() => chooseDate(todayDate)}
        className={cn(
         selectedDate === todayDate ? PORTAL_PRIMARY_BUTTON : PORTAL_SECONDARY_BUTTON,
         "px-3 py-2",
        )}
       >
        Today
       </button>
       <button
        type="button"
        onClick={() => chooseDate(tomorrowDate)}
        className={cn(
         selectedDate === tomorrowDate ? PORTAL_PRIMARY_BUTTON : PORTAL_SECONDARY_BUTTON,
         "px-3 py-2",
        )}
       >
        Tomorrow
       </button>
       <label className="text-xs text-ink-secondary">
        <span className="sr-only">Choose a date</span>
        <input
         type="date"
         aria-label="Choose a date"
         value={selectedDate}
         onChange={(event) => chooseDate(event.target.value)}
         className={cn(INPUT_CLASS, "w-auto py-1.5 text-[13px]")}
        />
       </label>
      </div>
     </div>

     <div className="mt-4 grid grid-cols-7 gap-1.5 border-t border-hairline pt-4">
      {(day?.weekDays ?? []).map((item: WeekDaySummary) => {
       const active = item.date === selectedDate;
       return (
        <button
         key={item.date}
         type="button"
         onClick={() => chooseDate(item.date)}
         className={cn(
          "flex min-w-0 flex-col items-center gap-1 rounded-md border px-1 py-2 text-center transition-colors",
          active
           ? "border-navy bg-accent-soft text-navy"
           : "border-hairline bg-canvas text-ink-secondary hover:border-navy",
         )}
        >
         <span className="text-[11px] font-medium">
          {DAY_LABEL_FULL[item.dayOfWeek].slice(0, 3)}
         </span>
         <span className="text-[11px] tabular-nums">
          {item.date.slice(8, 10)} {item.date.slice(5, 7)}
         </span>
         <span
          className={cn(
           "rounded-md px-1 py-0.5 text-[10px] font-medium leading-tight",
           SCHEDULE_STATUS_TONE[item.status] ?? "bg-surface text-ink-muted",
          )}
         >
          {SCHEDULE_STATUS_COMPACT_LABEL[item.status] ?? "Not Posted"}
         </span>
        </button>
       );
      })}
     </div>

     <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
      <Button variant="primary" onClick={() => void saveAndPublish()} disabled={saving || dayLoading}>
       {saving ? "Saving..." : "Save & Publish for Students"}
      </Button>
      <Button variant="secondary" onClick={() => void copyWhatsApp()}>
       Copy for WhatsApp
      </Button>
      <Button variant="secondary" onClick={openAddClass}>
       + Add Class
      </Button>
      <Button variant="secondary" onClick={openOffDayModal}>
       Mark as Off Day
      </Button>
      <Button variant="secondary" onClick={openCopyModal}>
       Copy From...
      </Button>
      <Button
       variant="danger"
       onClick={() => setResetConfirmOpen(true)}
       disabled={!day || (day.status === "NOT_CONFIRMED" && !dirty)}
      >
       Reset to Not Confirmed
      </Button>
     </div>

     {dirty ? (
      <p
       role="status"
       className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs leading-5 text-amber-900"
      >
       You have unsaved changes. Click Save & Publish for Students to post this
       schedule.
      </p>
     ) : null}

     <div className="mt-5">
      {draftMode === "OFF_DAY" ? (
       <div className="rounded-lg border border-claret/20 bg-claret/5 p-4">
        <p className="font-medium text-claret">Off Day selected</p>
        <p className="mt-1 text-sm leading-6 text-claret/90">
         Students will see No Classes / Off Day for this date after you save and
         publish.
        </p>
        <TextAreaField
         className="mt-4"
         label="Reason (optional)"
         rows={2}
         value={draftOffDayReason}
         onChange={(event) => {
          setDraftOffDayReason(event.target.value);
          setDirty(true);
         }}
         maxLength={300}
         placeholder="Example: Friday holiday or Teacher meeting"
        />
       </div>
      ) : sortedDraftClasses.length === 0 ? (
       <PortalEmpty
        title={
         day?.status === "NOT_CONFIRMED"
          ? "Not confirmed yet"
          : "No classes added yet"
        }
       >
        <p>
         Add tomorrow&apos;s classes or copy from an earlier date or saved
         template, then click Save &amp; Publish for Students. Or mark the day as
         an Off Day.
        </p>
       </PortalEmpty>
      ) : (
       <ul className="divide-y divide-hairline border-y border-hairline">
        {sortedDraftClasses.map((item) => (
         <li
          key={item.key}
          className="grid gap-2 py-3.5 sm:grid-cols-[140px_1fr_auto] sm:gap-4"
         >
          <p className="text-[13px] font-medium tabular-nums text-ink">
           {formatPortalTimeRange(item.startTime, item.endTime)}
          </p>
          <div className="min-w-0">
           <div className="flex flex-wrap items-center gap-2">
            <p
             className={cn(
              "font-display text-base font-semibold leading-snug tracking-[-0.01em]",
              item.classStatus === "CANCELLED"
               ? "text-ink-muted line-through decoration-claret/40"
               : "text-ink",
             )}
            >
             {item.courseCode.trim() ? `${item.courseCode.trim()} — ` : ""}
             {item.courseName}
            </p>
            {item.classStatus !== "SCHEDULED" ? (
             <PortalBadge
              label={DAILY_CLASS_STATUS_LABEL[item.classStatus] ?? item.classStatus}
              tone={
               DAILY_CLASS_STATUS_TONE[item.classStatus] ??
               "bg-surface text-ink-secondary"
              }
             />
            ) : null}
           </div>
           {[item.room.trim(), item.teacherName.trim(), item.note.trim()].filter(Boolean)
            .length > 0 ? (
            <p className="mt-1 text-[13px] leading-6 text-ink-secondary">
             {[
              item.room.trim() ? `Room ${item.room.trim()}` : "",
              item.teacherName.trim(),
              item.note.trim(),
             ]
              .filter(Boolean)
              .join(" — ")}
            </p>
           ) : null}
          </div>
          <div className="flex flex-wrap gap-1.5 sm:justify-end">
           <Button size="sm" variant="secondary" onClick={() => openEditClass(item)}>
            Edit
           </Button>
           <Button size="sm" variant="danger" onClick={() => removeDraftClass(item.key)}>
            Remove
           </Button>
          </div>
         </li>
        ))}
       </ul>
      )}

      <TextAreaField
       className="mt-5"
       label="Message for students (optional)"
       rows={2}
       value={draftGeneralNote}
       onChange={(event) => {
        setDraftGeneralNote(event.target.value);
        setDirty(true);
       }}
       maxLength={500}
       placeholder="Example: Bring lab apron for dyeing lab"
       hint="Shown with this date's schedule for your batch."
      />
     </div>
    </section>
   ) : (
    <div className="space-y-5">
     <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
      <div>
       <h2 className="font-display text-xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-2xl">
        Official / Generic Routine
       </h2>
       <p className="mt-2 max-w-[72ch] text-[13px] leading-6 text-ink-secondary">
        Upload the official semester routine photo or Google Drive PDF link here
        for reference. Because teachers don&apos;t always follow it, students
        will see a note telling them to check Confirm Classes for the real
        schedule.
       </p>
      </div>

      {genericError ? (
       <div className="mt-4">
        <Notice tone="error">{genericError}</Notice>
       </div>
      ) : null}

      {genericLoading && !generic ? (
       <div className="mt-5 h-48 animate-pulse rounded-lg bg-surface" aria-busy="true" />
      ) : (
       <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
         <ImageUploader
          label="Official Routine Photo"
          hint="JPG, PNG, WebP, or iPhone HEIC — max 10 MB. Keep the photo clear so students can zoom in and read the timetable."
          previewUrl={generic?.image?.url ?? null}
          previewAlt={generic?.image?.altText || generic?.label || "Official routine photo"}
          previewFit="contain"
          uploadLabel="Upload Routine Photo"
          replaceLabel="Replace Photo"
          deleteLabel="Delete Photo"
          onUpload={async (files, helpers) => {
           const [file] = files;
           if (file) await uploadRoutinePhoto(file, helpers);
          }}
          onReplace={(file, helpers) => uploadRoutinePhoto(file, helpers)}
          onRequestDelete={() => setDeleteImageConfirmOpen(true)}
          onPreviewClick={() => setLightboxOpen(true)}
         />
        </div>

        <form onSubmit={saveReferenceDetails} className="space-y-4">
         <TextField
          label="Routine Caption / Label"
          value={labelInput}
          onChange={(event) => setLabelInput(event.target.value)}
          maxLength={120}
          placeholder="Example: L-1 T-1 Official Routine"
         />
         <TextAreaField
          label="Short Reference Note (optional)"
          rows={3}
          value={noteInput}
          onChange={(event) => setNoteInput(event.target.value)}
          maxLength={600}
          placeholder={DEFAULT_GENERIC_ROUTINE_NOTE}
          hint={`If left blank, students will see: “${DEFAULT_GENERIC_ROUTINE_NOTE}”`}
         />

         <div className="border-t border-hairline pt-4">
          <TextField
           label="Google Drive PDF Link (optional)"
           type="url"
           value={driveInput}
           onChange={(event) => setDriveInput(event.target.value)}
           maxLength={800}
           placeholder="https://drive.google.com/file/d/.../view"
           hint={GENERIC_ROUTINE_DRIVE_TIP}
          />
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
           <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!drivePreviewReady}
            onClick={() => setDrivePreviewOpen(true)}
            title={
             drivePreviewReady
              ? "Preview the saved Google Drive link"
              : "Save Reference Details first to preview this link"
            }
           >
            Preview
           </Button>
           <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={clearingDrive || (!generic?.driveUrl && !driveInput.trim())}
            onClick={() => void clearDriveLink()}
           >
            {clearingDrive ? "Clearing..." : "Clear Link"}
           </Button>
           {!drivePreviewReady && driveInput.trim() ? (
            <span className="text-[11px] text-ink-muted">
             Save Reference Details to preview a new link.
            </span>
           ) : null}
          </div>
         </div>

         <Button type="submit" variant="primary" disabled={savingDetails}>
          {savingDetails ? "Saving..." : "Save Reference Details"}
         </Button>
        </form>
       </div>
      )}
     </section>

     <section className="border-t border-hairline pt-5">
      <button
       type="button"
       aria-expanded={showTemplates}
       onClick={() => setShowTemplates((visible) => !visible)}
       className="flex w-full flex-wrap items-center justify-between gap-2 text-left text-[13px] font-semibold text-ink-secondary transition-colors hover:text-navy"
      >
       <span>Optional: Save reusable class list for quick drafting</span>
       <span className="text-xs font-medium text-navy">
        {showTemplates ? "Hide" : "Show"}
       </span>
      </button>
      <p className="mt-1 max-w-[72ch] text-xs leading-5 text-ink-muted">
       Not shown to students automatically — only used when you click “Copy
       From” while confirming tomorrow&apos;s classes.
      </p>

      {showTemplates ? (
       <div className="mt-4 border border-hairline bg-canvas p-4 sm:p-5">
        {templateError ? <Notice tone="error">{templateError}</Notice> : null}
        {templateLoading ? (
         <div className="h-24 animate-pulse rounded-lg bg-surface" aria-busy="true" />
        ) : (
         <>
          <div className="flex flex-wrap items-center justify-between gap-3">
           <p className="text-sm font-medium text-ink">Saved Template Classes</p>
           <Button
            variant="secondary"
            size="sm"
            onClick={() => openAddSlot(dayOfWeekForDate(selectedDate))}
           >
            + Add Template Class
           </Button>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-2.5 border-b border-hairline pb-4">
           <label className="w-full max-w-[170px]">
            <span className="mb-1.5 block text-xs font-medium text-ink-secondary">
             Copy Template From
            </span>
            <select
             value={templateCopyFrom}
             onChange={(event) =>
              setTemplateCopyFrom(event.target.value as RoutineDayOfWeek)
             }
             className={cn(INPUT_CLASS, "appearance-auto py-1.5 text-xs")}
            >
             {templateDayOptions.map((dayCode) => (
              <option key={dayCode} value={dayCode}>
               {DAY_LABEL_FULL[dayCode]}
              </option>
             ))}
            </select>
           </label>
           <label className="w-full max-w-[170px]">
            <span className="mb-1.5 block text-xs font-medium text-ink-secondary">
             Copy Template To
            </span>
            <select
             value={templateCopyTo}
             onChange={(event) =>
              setTemplateCopyTo(event.target.value as RoutineDayOfWeek)
             }
             className={cn(INPUT_CLASS, "appearance-auto py-1.5 text-xs")}
            >
             {templateDayOptions.map((dayCode) => (
              <option key={dayCode} value={dayCode}>
               {DAY_LABEL_FULL[dayCode]}
              </option>
             ))}
            </select>
           </label>
           <Button
            variant="secondary"
            size="sm"
            disabled={templateCopying || templateCopyFrom === templateCopyTo}
            onClick={() => void copyTemplateDaySlots()}
           >
            {templateCopying ? "Copying..." : "Copy Template Day"}
           </Button>
          </div>

          <div className="mt-4 divide-y divide-hairline border-y border-hairline">
           {ROUTINE_DAYS.map((dayCode) => {
            const slots = templateSlotsForDay(dayCode);
            if (slots.length === 0) return null;
            return (
             <div key={dayCode} className="py-4">
              <h3 className="font-display text-base font-semibold tracking-[-0.01em] text-ink">
               {DAY_LABEL_FULL[dayCode]}
              </h3>
              <ul className="mt-2 space-y-2">
               {slots.map((slot) => (
                <li
                 key={slot.id}
                 className="flex flex-wrap items-start justify-between gap-3"
                >
                 <div className="min-w-0">
                  <p className="text-[13px] font-medium tabular-nums text-ink">
                   {formatPortalTimeRange(slot.startTime, slot.endTime)} —{" "}
                   {slot.courseCode} {slot.courseTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                   {[
                    CR_SLOT_TYPE_LABEL[slot.type] ?? "Class",
                    slot.room.trim() ? `Room ${slot.room.trim()}` : "",
                    slot.teacher.trim(),
                    slot.note.trim(),
                   ]
                    .filter(Boolean)
                    .join(" — ") || "No room or teacher set"}
                  </p>
                 </div>
                 <div className="flex flex-wrap gap-1.5">
                  <Button
                   size="sm"
                   variant="secondary"
                   onClick={() => openEditSlot(slot)}
                  >
                   Edit
                  </Button>
                  <Button
                   size="sm"
                   variant="danger"
                   onClick={() => setSlotDeleteTarget(slot)}
                  >
                   Delete
                  </Button>
                 </div>
                </li>
               ))}
              </ul>
             </div>
            );
           })}
           {templateSlots.length === 0 ? (
            <p className="py-4 text-sm text-ink-muted">
             No reusable template classes saved yet.
            </p>
           ) : null}
          </div>
         </>
        )}
       </div>
      ) : null}
     </section>
    </div>
   )}

   <CinemaModal
    open={classModal !== null}
    onClose={() => {
     if (!saving) setClassModal(null);
    }}
    title={classModal?.mode === "edit" ? "Edit Class" : "Add a Class"}
    description="Enter the class details for this date. Students will see this after you click Save & Publish for Students."
    maxWidthClass="max-w-2xl"
   >
    <form onSubmit={submitClassForm} className="space-y-4">
     {classError ? <Notice tone="error">{classError}</Notice> : null}
     <div className="grid gap-4 sm:grid-cols-2">
      <TextField
       className="sm:col-span-2"
       label="Course Name"
       value={classForm.courseName}
       onChange={(event) =>
        setClassForm({ ...classForm, courseName: event.target.value })
       }
       maxLength={160}
       placeholder="Example: Yarn Manufacturing"
       required
      />
      <TextField
       label="Course Code (optional)"
       value={classForm.courseCode}
       onChange={(event) =>
        setClassForm({ ...classForm, courseCode: event.target.value })
       }
       maxLength={24}
       placeholder="Example: YE 101"
      />
      <SelectField
       label="Class Status"
       value={classForm.classStatus}
       onChange={(event) =>
        setClassForm({
         ...classForm,
         classStatus: event.target.value as DailyClassStatus,
        })
       }
      >
       {DAILY_CLASS_STATUS_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
         {option.label}
        </option>
       ))}
      </SelectField>
      <TextField
       label="Start Time"
       type="time"
       value={classForm.startTime}
       onChange={(event) =>
        setClassForm({ ...classForm, startTime: event.target.value })
       }
       required
      />
      <TextField
       label="End Time"
       type="time"
       value={classForm.endTime}
       onChange={(event) =>
        setClassForm({ ...classForm, endTime: event.target.value })
       }
       required
      />
      <TextField
       label="Room (optional)"
       value={classForm.room}
       onChange={(event) => setClassForm({ ...classForm, room: event.target.value })}
       maxLength={120}
       placeholder="Example: Room 305"
      />
      <TextField
       label="Teacher Name (optional)"
       value={classForm.teacherName}
       onChange={(event) =>
        setClassForm({ ...classForm, teacherName: event.target.value })
       }
       maxLength={120}
       placeholder="Example: Md. Rahman"
      />
      <TextField
       className="sm:col-span-2"
       label="Short Note (optional)"
       value={classForm.note}
       onChange={(event) => setClassForm({ ...classForm, note: event.target.value })}
       maxLength={500}
       placeholder="Example: Bring lab coat"
      />
     </div>
     <div className="flex justify-end gap-2">
      <Button variant="secondary" disabled={saving} onClick={() => setClassModal(null)}>
       Cancel
      </Button>
      <Button type="submit" variant="primary" disabled={saving}>
       {classModal?.mode === "edit" ? "Save Class" : "Add Class"}
      </Button>
     </div>
    </form>
   </CinemaModal>

   <CinemaModal
    open={offDayModalOpen}
    onClose={() => setOffDayModalOpen(false)}
    title="Mark as Off Day"
    description="Students will see No Classes / Off Day for this date after you save and publish. A reason is optional."
    maxWidthClass="max-w-md"
   >
    <form onSubmit={submitOffDayModal} className="space-y-4">
     <TextAreaField
      label="Reason (optional)"
      rows={2}
      value={offDayReasonInput}
      onChange={(event) => setOffDayReasonInput(event.target.value)}
      maxLength={300}
      placeholder="Example: Friday holiday or Teacher strike"
     />
     <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={() => setOffDayModalOpen(false)}>
       Cancel
      </Button>
      <Button type="submit" variant="primary">
       Set as Off Day
      </Button>
     </div>
    </form>
   </CinemaModal>

   <CinemaModal
    open={copyModalOpen}
    onClose={() => {
     if (!copying) setCopyModalOpen(false);
    }}
    title="Copy From..."
    description="Copy classes into this date's draft. Nothing is posted until you click Save & Publish for Students."
    maxWidthClass="max-w-lg"
   >
    <form onSubmit={submitCopy} className="space-y-4">
     {copyError ? <Notice tone="error">{copyError}</Notice> : null}
     <SelectField
      label="Copy From Where?"
      value={copySourceType}
      onChange={(event) =>
       setCopySourceType(event.target.value as "date" | "template")
      }
     >
      <option value="date">Earlier confirmed date</option>
      <option value="template">Saved template slots</option>
     </SelectField>
     {copySourceType === "date" ? (
      <TextField
       label="Confirmed Date"
       type="date"
       value={copySourceDate}
       onChange={(event) => setCopySourceDate(event.target.value)}
       hint="Only dates with a confirmed schedule can be copied."
      />
     ) : (
      <SelectField
       label="Template Day"
       value={copyTemplateDay}
       onChange={(event) =>
        setCopyTemplateDay(event.target.value as RoutineDayOfWeek)
       }
       hint={
        templateSlotsForDay(copyTemplateDay).length > 0
         ? `${templateSlotsForDay(copyTemplateDay).length} saved template class${templateSlotsForDay(copyTemplateDay).length === 1 ? "" : "es"} available.`
         : "No saved template classes for this day yet."
       }
      >
       {ROUTINE_DAYS.map((dayCode) => (
        <option key={dayCode} value={dayCode}>
         {DAY_LABEL_FULL[dayCode]} (
         {templateSlotsForDay(dayCode).length})
        </option>
       ))}
      </SelectField>
     )}
     <div className="flex justify-end gap-2">
      <Button variant="secondary" disabled={copying} onClick={() => setCopyModalOpen(false)}>
       Cancel
      </Button>
      <Button type="submit" variant="primary" disabled={copying}>
       {copying ? "Copying..." : "Copy Classes"}
      </Button>
     </div>
    </form>
   </CinemaModal>

   <CinemaModal
    open={slotModal !== null}
    onClose={() => {
     if (!slotBusy) setSlotModal(null);
    }}
    title={slotModal?.mode === "edit" ? "Edit Template Class" : "Add Template Class"}
    description="Saved template classes are optional and never shown to students automatically. They only help pre-fill drafts when you click Copy From."
    maxWidthClass="max-w-2xl"
   >
    <form onSubmit={submitSlotForm} className="space-y-4">
     {slotError ? <Notice tone="error">{slotError}</Notice> : null}
     <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
       label="Day of the Week"
       value={slotForm.dayOfWeek}
       onChange={(event) =>
        setSlotForm({
         ...slotForm,
         dayOfWeek: event.target.value as RoutineDayOfWeek,
        })
       }
      >
       {ROUTINE_DAYS.map((dayCode) => (
        <option key={dayCode} value={dayCode}>
         {DAY_LABEL_FULL[dayCode]}
        </option>
       ))}
      </SelectField>
      <SelectField
       label="Class Type"
       value={slotForm.type}
       onChange={(event) =>
        setSlotForm({
         ...slotForm,
         type: event.target.value as TemplateSlot["type"],
        })
       }
      >
       {CR_SLOT_TYPE_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
         {option.label}
        </option>
       ))}
      </SelectField>
      <TextField
       label="Start Time"
       type="time"
       value={slotForm.startTime}
       onChange={(event) =>
        setSlotForm({ ...slotForm, startTime: event.target.value })
       }
       required
      />
      <TextField
       label="End Time"
       type="time"
       value={slotForm.endTime}
       onChange={(event) =>
        setSlotForm({ ...slotForm, endTime: event.target.value })
       }
       required
      />
      <TextField
       label="Course Code"
       value={slotForm.courseCode}
       onChange={(event) =>
        setSlotForm({ ...slotForm, courseCode: event.target.value })
       }
       maxLength={24}
       placeholder="Example: YE 101"
       required
      />
      <TextField
       label="Course Name"
       value={slotForm.courseTitle}
       onChange={(event) =>
        setSlotForm({ ...slotForm, courseTitle: event.target.value })
       }
       maxLength={160}
       placeholder="Example: Yarn Manufacturing"
       required
      />
      <TextField
       label="Room"
       value={slotForm.room}
       onChange={(event) => setSlotForm({ ...slotForm, room: event.target.value })}
       maxLength={120}
       placeholder="Example: Room 204"
      />
      <TextField
       label="Teacher"
       value={slotForm.teacher}
       onChange={(event) => setSlotForm({ ...slotForm, teacher: event.target.value })}
       maxLength={120}
       placeholder="Example: Md. Rahman"
      />
     </div>
     <TextField
      label="Note (optional)"
      value={slotForm.note}
      onChange={(event) => setSlotForm({ ...slotForm, note: event.target.value })}
      maxLength={500}
      placeholder="Example: Bring lab coat"
     />
     <div className="flex justify-end gap-2">
      <Button variant="secondary" disabled={slotBusy} onClick={() => setSlotModal(null)}>
       Cancel
      </Button>
      <Button type="submit" variant="primary" disabled={slotBusy}>
       {slotBusy
        ? "Saving..."
        : slotModal?.mode === "edit"
         ? "Save Template Class"
         : "Add Template Class"}
      </Button>
     </div>
    </form>
   </CinemaModal>

   <ConfirmDialog
    open={pendingDate !== null}
    title="Discard unsaved changes?"
    message="You have changes for this date that are not posted yet. Switch to the other date and discard those changes?"
    confirmLabel="Discard & Switch"
    confirmVariant="primary"
    onCancel={() => setPendingDate(null)}
    onConfirm={confirmDiscardDateSwitch}
   />

   <ConfirmDialog
    open={resetConfirmOpen}
    title="Reset to Not Confirmed?"
    message={`The confirmed schedule, off day, or draft saved for ${formatPortalDayLong(selectedDate)} will be removed. Students will see “Not Confirmed Yet” for this date.`}
    confirmLabel="Reset Date"
    busy={resetting}
    onCancel={() => {
     if (!resetting) setResetConfirmOpen(false);
    }}
    onConfirm={() => void confirmResetDay()}
   />

   <ConfirmDialog
    open={deleteImageConfirmOpen}
    title="Delete the official routine photo?"
    message="Students will no longer see the official routine photo. Any Drive PDF link or reference details you added are kept."
    confirmLabel="Delete Photo"
    busy={deletingImage}
    onCancel={() => {
     if (!deletingImage) setDeleteImageConfirmOpen(false);
    }}
    onConfirm={() => void confirmDeleteRoutinePhoto()}
   />

   <ConfirmDialog
    open={slotDeleteTarget !== null}
    title="Delete this template class?"
    message={
     slotDeleteTarget
      ? `${DAY_LABEL_FULL[slotDeleteTarget.dayOfWeek]} ${formatPortalTimeRange(slotDeleteTarget.startTime, slotDeleteTarget.endTime)} ${slotDeleteTarget.courseCode} will be removed from the saved template list. Confirmed student schedules are not changed.`
      : ""
    }
    confirmLabel="Delete Template Class"
    busy={slotBusy}
    onCancel={() => {
     if (!slotBusy) setSlotDeleteTarget(null);
    }}
    onConfirm={() => void confirmDeleteSlot()}
   />

   <DrivePreviewModal
    open={drivePreviewOpen}
    onClose={() => setDrivePreviewOpen(false)}
    resource={
     generic?.driveLink
      ? {
         title: generic.label.trim() || "Official Routine (PDF)",
         driveType: generic.driveLink.driveType,
         driveId: generic.driveLink.driveId,
         resourceKey: generic.driveLink.resourceKey,
         embedUrl: generic.driveLink.embedUrl,
         openUrl: generic.driveLink.openUrl,
         downloadUrl: generic.driveLink.downloadUrl,
        }
      : null
    }
   />

   {lightboxOpen && generic?.image ? (
    <Lightbox
     items={[
      {
       id: "official-routine",
       src: generic.image.url,
       title: generic.label.trim() || "Official Routine",
       caption: generic.note.trim() || DEFAULT_GENERIC_ROUTINE_NOTE,
       alt: generic.image.altText || "Official routine photo",
      },
     ]}
     index={0}
     onClose={() => setLightboxOpen(false)}
     onIndexChange={() => undefined}
    />
   ) : null}
  </div>
 );
}
