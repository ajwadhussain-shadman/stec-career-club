export interface ApiErrorPayload {
 error?: string;
 message?: string;
 details?: unknown;
}

export type DepartmentValue = "YARN" | "FABRIC" | "WET_PROCESS" | "APPAREL";

export interface CohortOption {
 id: string;
 department: DepartmentValue;
 batchNumber: number;
 batchLabel: string;
 activeLevelTerm: string;
}

export interface ActiveCohortsResponse {
 items: CohortOption[];
}

export interface AccountUser {
 id: string;
 name: string;
 email: string;
 image?: string | null;
 role?: "STUDENT" | "CR" | "ADMIN" | string;
 status?: "PENDING" | "APPROVED" | "REJECTED" | string;
 cohortId?: string | null;
 studentId?: string | null;
 department?: string | null;
 batchLabel?: string | null;
 phone?: string | null;
 isClubMember?: boolean;
 rejectedReason?: string | null;
}

export interface MeResponse {
 user: AccountUser;
 hasPassword: boolean;
 session?: {
  id: string;
  createdAt: string;
  expiresAt: string;
 };
}
