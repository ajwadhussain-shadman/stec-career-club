import {
 DAY_LABEL_FULL,
 SLOT_TYPE_LABEL,
 departmentLabel,
 formatPortalTimeRange,
} from "@/lib/portal";
import type { CrCohort, CrStudent } from "@/types/cr";
import type { PortalSlot } from "@/types/portal";

export function crApiPath(path: string): string {
 if (typeof window === "undefined") return path;
 const cohortId = new URLSearchParams(window.location.search).get("cohortId") ?? "";
 if (!/^[a-f\d]{24}$/i.test(cohortId)) return path;
 return `${path}${path.includes("?") ? "&" : "?"}cohortId=${encodeURIComponent(cohortId)}`;
}

export function crCohortLine(cohort: CrCohort | null | undefined): string {
 if (!cohort) return "No batch assigned yet";
 const parts = [departmentLabel(cohort.department), cohort.batchLabel];
 if (cohort.activeLevelTerm.trim()) parts.push(cohort.activeLevelTerm.trim());
 return parts.filter(Boolean).join(" — ");
}

export const CR_CHANGE_LABEL: Record<string, string> = {
 OFF_DAY: "Day Off",
 CANCELLED: "Class Cancelled",
 ROOM_SWAP: "Room Changed",
 RESCHEDULED: "Moved to a New Time",
 EXTRA_CLASS: "Extra Class",
};

export const CR_CHANGE_OPTIONS = [
 { value: "OFF_DAY", label: "Day Off (No Classes)" },
 { value: "CANCELLED", label: "Class Cancelled" },
 { value: "ROOM_SWAP", label: "Room Changed" },
 { value: "RESCHEDULED", label: "Class Moved to a New Time" },
 { value: "EXTRA_CLASS", label: "Extra Class" },
] as const;

export const CR_SLOT_TYPE_OPTIONS = [
 { value: "THEORY", label: "Theory Class" },
 { value: "LAB", label: "Lab Class" },
 { value: "SEMINAR", label: "Seminar" },
 { value: "TUTORIAL", label: "Tutorial" },
 { value: "OTHER", label: "Other" },
] as const;

export const CR_STUDENT_STATUS_LABEL: Record<string, string> = {
 PENDING: "Waiting to Approve",
 APPROVED: "Approved",
 REJECTED: "Rejected",
};

export const CR_STUDENT_STATUS_TONE: Record<string, string> = {
 PENDING: "bg-amber-50 text-amber-800",
 APPROVED: "bg-emerald-50 text-emerald-800",
 REJECTED: "bg-claret/10 text-claret",
};

export const CR_EVENT_STATUS_LABEL: Record<string, string> = {
 DRAFT: "Draft",
 PENDING_ADMIN: "Waiting for Admin",
 PUBLISHED: "Approved & Live",
 ARCHIVED: "Archived",
};

export const CR_EVENT_STATUS_TONE: Record<string, string> = {
 DRAFT: "bg-surface text-ink-secondary",
 PENDING_ADMIN: "bg-amber-50 text-amber-800",
 PUBLISHED: "bg-emerald-50 text-emerald-800",
 ARCHIVED: "bg-claret/10 text-claret",
};

export const CR_PRIORITY_LABEL: Record<string, string> = {
 NORMAL: "Normal",
 URGENT: "Urgent",
};

export const CR_PRIORITY_TONE: Record<string, string> = {
 NORMAL: "bg-surface text-ink-secondary",
 URGENT: "bg-amber-50 text-amber-800",
};

export function formatCrStudentBatch(student: CrStudent): string {
 const department = departmentLabel(student.department);
 const parts = [department, student.batchLabel ?? ""];
 if (!parts[0] && !parts[1]) return "Batch details not added yet";
 return parts.filter(Boolean).join(" — ");
}

export function formatCrSlotLabel(slot: PortalSlot): string {
 const day = DAY_LABEL_FULL[slot.dayOfWeek] ?? slot.dayOfWeek;
 return `${day} — ${formatPortalTimeRange(slot.startTime, slot.endTime)} — ${slot.courseCode} ${slot.courseTitle}`;
}

export const CR_DAY_LABEL = DAY_LABEL_FULL;
export const CR_SLOT_TYPE_LABEL = SLOT_TYPE_LABEL;
