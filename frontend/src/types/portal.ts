import type { EventItem } from "./cms";
import type { DailyDay, GenericRoutine } from "./routine";

export type PortalDayOfWeek = "SAT" | "SUN" | "MON" | "TUE" | "WED" | "THU" | "FRI";
export type PortalSlotType = "THEORY" | "LAB" | "SEMINAR" | "TUTORIAL" | "OTHER";
export type PortalOverrideType =
 | "OFF_DAY"
 | "CANCELLED"
 | "RESCHEDULED"
 | "EXTRA_CLASS"
 | "ROOM_SWAP";
export type PortalDayState = "OFF_DAY" | "SCHEDULED" | "EMPTY";
export type PortalMergedStatus =
 | "REGULAR"
 | "CANCELLED"
 | "ROOM_SWAP"
 | "RESCHEDULED"
 | "EXTRA_CLASS";
export type PortalResourceKind = "NOTE" | "QUESTION";
export type PortalAnnouncementScope = "COHORT" | "ALL_STUDENTS" | "PUBLIC";
export type PortalAnnouncementPriority = "NORMAL" | "URGENT";

export interface PortalCRContact {
 name: string;
 email: string;
}

export interface PortalCohort {
 id: string;
 department: string;
 batchNumber: number;
 batchLabel: string;
 session: string;
 activeLevelTerm: string;
 isActive: boolean;
 cr: PortalCRContact | null;
}

export interface PortalProfile {
 id: string;
 name: string;
 email: string;
 image: string | null;
 role: "STUDENT" | "CR" | "ADMIN" | string;
 status: string;
 phone: string;
 studentId: string;
 department: string | null;
 batchLabel: string | null;
 cohortId: string | null;
 isClubMember: boolean;
}

export interface PortalMergedClass {
 id: string;
 slotId: string | null;
 overrideId: string | null;
 date: string;
 dayOfWeek: PortalDayOfWeek;
 startTime: string;
 endTime: string;
 originalStartTime: string | null;
 originalEndTime: string | null;
 courseCode: string;
 courseTitle: string;
 type: PortalSlotType | null;
 room: string;
 originalRoom: string | null;
 teacher: string;
 note: string;
 status: PortalMergedStatus;
 reason: string;
}

export interface PortalSlot {
 id: string;
 dayOfWeek: PortalDayOfWeek;
 startTime: string;
 endTime: string;
 courseCode: string;
 courseTitle: string;
 type: PortalSlotType;
 room: string;
 teacher: string;
 note: string;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface PortalOverride {
 id: string;
 date: string;
 overrideType: PortalOverrideType;
 targetSlotId: string | null;
 startTime: string | null;
 endTime: string | null;
 courseCode: string;
 courseTitle: string;
 type: PortalSlotType | null;
 room: string;
 teacher: string;
 reason: string;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface PortalMergedDay {
 date: string;
 dayOfWeek: PortalDayOfWeek;
 state: PortalDayState;
 offDayReason: string | null;
 classes: PortalMergedClass[];
}

export interface PortalDayWithOverrides extends PortalMergedDay {
 overrides: PortalOverride[];
}

export interface PortalAnnouncement {
 id: string;
 title: string;
 body: string;
 scope: PortalAnnouncementScope;
 cohortId: string | null;
 priority: PortalAnnouncementPriority;
 expiresAt: string | null;
 createdBy: string;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface PortalOverview {
 profile: PortalProfile;
 cohort: PortalCohort | null;
 today: DailyDay & {
  time: string;
  events: EventItem[];
 };
 tomorrow: DailyDay;
 hasGenericRoutine: boolean;
 announcements: PortalAnnouncement[];
 upcomingEvents: EventItem[];
 counts: {
  resources: number;
  upcomingEvents: number;
  activeNotices: number;
 };
 generatedAt: string;
 timezone: string;
}

export interface PortalRoutine {
 cohort: PortalCohort | null;
 weekStart: string;
 weekEnd: string;
 today: DailyDay;
 tomorrow: DailyDay;
 days: DailyDay[];
 genericRoutine: GenericRoutine;
 generatedAt: string;
 timezone: string;
}

export interface PortalResource {
 id: string;
 kind: PortalResourceKind;
 title: string;
 description: string;
 department: string;
 levelTerm: string;
 courseCode: string;
 courseTitle: string;
 examType: "TERM_TEST" | "MID" | "FINAL" | "QUIZ" | "LAB_FINAL" | "OTHER" | null;
 examYear: number | null;
 batchLabel: string;
 driveUrl: string;
 driveType: "FILE" | "FOLDER" | "DOC" | "SHEET" | "SLIDES";
 driveId: string;
 resourceKey: string | null;
 embedUrl: string | null;
 openUrl: string;
 downloadUrl: string | null;
 visibility: "COHORT" | "DEPARTMENT" | "ALL_STUDENTS";
 brokenReportCount: number;
 needsCheck: boolean;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface PortalResourcesResponse {
 cohort: PortalCohort | null;
 items: PortalResource[];
 total: number;
 availableLevelTerms: string[];
}

export interface PortalAnnouncementsResponse {
 items: PortalAnnouncement[];
 pagination: {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
 };
}

export interface PortalEventsResponse {
 items: EventItem[];
 total: number;
}

export interface PortalProfileResponse {
 profile: PortalProfile;
 cohort: PortalCohort | null;
}
