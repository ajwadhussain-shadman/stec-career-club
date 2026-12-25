import type { ImageUrls } from "./cms";

export interface AdminImage {
 url: string;
 altText: string;
 urls: ImageUrls;
 publicId?: string;
}

export interface Pagination {
 page: number;
 limit: number;
 total: number;
 totalPages: number;
}

export interface Paginated<T> {
 items: T[];
 pagination: Pagination;
}

/* -------------------------------- Events --------------------------------- */

export type EventType = "event" | "program";
export type EventCategory =
 | "SEMINAR"
 | "WORKSHOP"
 | "COMPETITION"
 | "CAMPUS_FUNCTION"
 | "ORIENTATION"
 | "INDUSTRIAL_TOUR";
export type EventStatus = "DRAFT" | "PENDING_ADMIN" | "PUBLISHED" | "ARCHIVED";
export type EventVisibility = "PUBLIC" | "STUDENTS_ONLY";
export type ScheduleState = "upcoming" | "ongoing" | "past";

export interface AdminEventGalleryItem {
 id: string;
 url: string;
 publicId: string;
 caption: string;
 altText: string;
 order: number;
 urls: ImageUrls;
}

export interface AdminEvent {
 id: string;
 title: string;
 slug: string;
 type: EventType;
 category: EventCategory;
 status: EventStatus;
 visibility: EventVisibility;
 scheduleState: ScheduleState;
 date: string;
 endDate: string | null;
 startTime: string;
 endTime: string | null;
 startAt: string | null;
 endAt: string | null;
 venue: string;
 shortSummary: string;
 description: string;
 speakerName: string;
 speakerBio: string;
 collaborators: string[];
 registrationUrl: string;
 registrationDeadline: string | null;
 coverImage: AdminImage | null;
 gallery: AdminEventGalleryItem[];
 order: number;
 isFeaturedOnHome: boolean;
 featuredBadge: string;
 submittedBy: string | null;
 approvedBy: string | null;
 createdAt: string | null;
 updatedAt: string | null;
}

/* ------------------------------- Leadership ------------------------------- */

export type LeadershipGroup = string;

export interface Leader {
 id: string;
 name: string;
 group: LeadershipGroup;
 roleTitle: string;
 wing: string;
 department: string;
 batchLabel: string;
 bio: string;
 shortQuote: string;
 photo: AdminImage | null;
 cardImage: AdminImage | null;
 linkedinUrl: string;
 email: string;
 tenureLabel: string;
 displayOrder: number;
 isActive: boolean;
 showOnHome: boolean;
 createdAt: string | null;
 updatedAt: string | null;
}

/* ---------------------------------- Blog ---------------------------------- */

export type BlogCategory = "CAREER_TIPS" | "EVENT_RECAP" | "RESEARCH" | "NOTICE";
export type BlogStatus = "DRAFT" | "PUBLISHED";

export interface AdminBlogPost {
 id: string;
 title: string;
 slug: string;
 category: BlogCategory;
 excerpt: string;
 contentMarkdown: string;
 coverImage: AdminImage | null;
 authorName: string;
 authorRole: string;
 publishedAt: string | null;
 status: BlogStatus;
 createdAt: string | null;
 updatedAt: string | null;
}

export type AnnouncementScope = "COHORT" | "ALL_STUDENTS" | "PUBLIC";
export type AnnouncementPriority = "NORMAL" | "URGENT";

export interface AdminAnnouncement {
 id: string;
 title: string;
 body: string;
 scope: AnnouncementScope;
 cohortId: string | null;
 priority: AnnouncementPriority;
 expiresAt: string | null;
 createdBy: string;
 createdAt: string | null;
 updatedAt: string | null;
}

/* -------------------------------- Partners -------------------------------- */

export type PartnerType = "CLUB" | "ASSOCIATION" | "CORPORATE" | "MOU";

export interface AdminPartner {
 id: string;
 name: string;
 type: PartnerType;
 logo: AdminImage | null;
 websiteUrl: string;
 description: string;
 displayOrder: number;
 isActive: boolean;
 createdAt: string | null;
 updatedAt: string | null;
}

/* --------------------------------- Contact -------------------------------- */

export interface AdminContactMessage {
 id: string;
 name: string;
 email: string;
 subject: string;
 message: string;
 isRead: boolean;
 isHandled: boolean;
 handledBy: string | null;
 createdAt: string | null;
 updatedAt: string | null;
}

/* --------------------------------- Cohorts -------------------------------- */

export type Department = "YARN" | "FABRIC" | "WET_PROCESS" | "APPAREL";

export interface AdminCohort {
 id: string;
 department: Department;
 batchNumber: number;
 batchLabel: string;
 session: string;
 activeLevelTerm: string;
 crUserId: string | null;
 isActive: boolean;
 createdAt: string | null;
 updatedAt: string | null;
 crUser?: { id: string; name: string; email: string } | null;
}

/* ---------------------------------- Users --------------------------------- */

export type UserRole = "STUDENT" | "CR" | "ADMIN";
export type UserStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface AdminUser {
 id: string;
 name: string;
 email: string;
 image: string | null;
 role: UserRole;
 status: UserStatus;
 cohortId: string | null;
 cohort: {
  id: string;
  department: Department;
  batchNumber: number;
  batchLabel: string;
  activeLevelTerm: string;
  isActive: boolean;
 } | null;
 studentId: string | null;
 pendingChangeSummary: string | null;
 department: string | null;
 batchLabel: string | null;
 phone: string | null;
 isClubMember: boolean;
 rejectedReason: string | null;
 approvedBy: string | null;
 createdAt: string | null;
 updatedAt: string | null;
}

/* ------------------------------- Memberships ------------------------------ */

export type MembershipStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface AdminMembership {
 id: string;
 userId: string | null;
 name: string;
 email: string;
 phone: string;
 studentId: string;
 department: Department;
 batchLabel: string;
 preferredWing: string;
 motivation: string;
 paymentTxnId: string;
 status: MembershipStatus;
 reviewedBy: string | null;
 reviewNote: string;
 createdAt: string | null;
 updatedAt: string | null;
}

/* --------------------------- Routines & overrides ------------------------- */

export type DayOfWeek = "SAT" | "SUN" | "MON" | "TUE" | "WED" | "THU" | "FRI";
export type SlotType = "THEORY" | "LAB" | "SEMINAR" | "TUTORIAL" | "OTHER";
export type OverrideType =
 | "OFF_DAY"
 | "CANCELLED"
 | "RESCHEDULED"
 | "EXTRA_CLASS"
 | "ROOM_SWAP";

export interface RoutineSlot {
 id: string;
 cohortId: string;
 dayOfWeek: DayOfWeek;
 startTime: string;
 endTime: string;
 courseCode: string;
 courseTitle: string;
 type: SlotType;
 room: string;
 teacher: string;
 note: string;
 updatedBy: string;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface ScheduleOverride {
 id: string;
 cohortId: string;
 date: string;
 overrideType: OverrideType;
 targetSlotId: string | null;
 startTime: string | null;
 endTime: string | null;
 courseCode: string;
 courseTitle: string;
 type: SlotType | null;
 room: string;
 teacher: string;
 reason: string;
 updatedBy: string;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface RoutinePreview {
 cohort: AdminCohort;
 date: string;
 dayOfWeek: DayOfWeek;
 state: "SCHEDULED" | "OFF_DAY" | "EMPTY";
 offDayReason: string | null;
 slots: RoutineSlot[];
 overrides: ScheduleOverride[];
 events: Array<{ id: string; title: string; startAt: string | null; endAt: string | null; venue: string }>;
 generatedAt: string;
}

/* --------------------------------- Resources ------------------------------- */

export type ResourceKind = "NOTE" | "QUESTION";
export type ResourceDepartment = Department | "COMMON";
export type ExamType = "TERM_TEST" | "MID" | "FINAL" | "QUIZ" | "LAB_FINAL" | "OTHER";
export type ResourceVisibility = "COHORT" | "DEPARTMENT" | "ALL_STUDENTS";

export interface StudyResource {
 id: string;
 kind: ResourceKind;
 title: string;
 description: string;
 department: ResourceDepartment;
 levelTerm: string;
 courseCode: string;
 courseTitle: string;
 examType: ExamType | null;
 examYear: number | null;
 batchLabel: string;
 driveUrl: string;
 driveType: "FILE" | "FOLDER" | "DOC" | "SHEET" | "SLIDES";
 driveId: string;
 resourceKey: string | null;
 embedUrl: string | null;
 openUrl: string;
 downloadUrl: string | null;
 cohortId: string;
 visibility: ResourceVisibility;
 postedBy: string;
 posterRole: "CR" | "ADMIN";
 brokenReportCount: number;
 needsCheck: boolean;
 createdAt: string | null;
 updatedAt: string | null;
}

/* ---------------------------------- Audit --------------------------------- */

export interface AuditEntry {
 id: string;
 actorId: string;
 actorRole: string;
 action: string;
 targetEntity: string;
 targetId: string;
 targetCohortId: string | null;
 summary: string;
 createdAt: string | null;
}

export interface OverviewData {
 kpis: {
  totalUsers: number;
  pendingStudents: number;
  activeCohorts: number;
  pendingDonations: number;
  pendingEventProposals: number;
  flaggedDriveLinks: number;
  activeMediaAssets: number;
 };
 latestAuditLogs: AuditEntry[];
}
