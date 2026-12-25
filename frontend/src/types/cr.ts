import type { AdminEvent } from "./admin";
import type {
 PortalAnnouncement,
 PortalDayWithOverrides,
 PortalOverride,
 PortalResource,
 PortalSlot,
} from "./portal";
import type { DailyDay } from "./routine";
import type { EventItem } from "./cms";

export interface CrCohort {
 id: string;
 department: string;
 batchNumber: number;
 batchLabel: string;
 session: string;
 activeLevelTerm: string;
 isActive: boolean;
}

export interface CrActor {
 id: string;
 name: string;
 email: string;
 role: "CR" | "ADMIN";
}

export interface CrOverview {
 actor: CrActor;
 cohort: CrCohort;
 today: DailyDay & {
  time: string;
  events: EventItem[];
 };
 tomorrow: DailyDay;
 counts: {
  pendingStudents: number;
  approvedStudents: number;
  needsFixLinks: number;
  activeNotices: number;
  eventIdeasWaiting: number;
  eventIdeasApproved: number;
 };
 generatedAt: string;
 timezone: string;
}

export interface CrRoutine {
 cohort: CrCohort;
 weekStart: string;
 weekEnd: string;
 today: string;
 days: PortalDayWithOverrides[];
 regularSlots: PortalSlot[];
 overrides: PortalOverride[];
 generatedAt: string;
 timezone: string;
}

export interface CrResourcesResponse {
 cohort: CrCohort;
 items: PortalResource[];
 total: number;
 availableLevelTerms: string[];
}

export interface CrStudent {
 id: string;
 name: string;
 email: string;
 image: string | null;
 role: string;
 status: "PENDING" | "APPROVED" | "REJECTED";
 cohortId: string | null;
 studentId: string | null;
 pendingChangeSummary: string | null;
 department: string | null;
 batchLabel: string | null;
 phone: string;
 isClubMember: boolean;
 rejectedReason: string | null;
 approvedBy: string | null;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface CrStudentsResponse {
 cohort: CrCohort;
 items: CrStudent[];
 pagination: {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
 };
}

export interface CrAnnouncementsResponse {
 cohort: CrCohort;
 items: PortalAnnouncement[];
}

export interface CrEventsResponse {
 cohort: CrCohort;
 items: AdminEvent[];
}

export interface CrSingleItemResponse<T> {
 item: T;
}
