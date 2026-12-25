import type { ImageUrls } from "./cms";

export type TopResultEntryType = "STUDENT" | "RESULT_CARD";
export type TopResultVisibility = "PUBLIC" | "STUDENTS_ONLY";
export type ResultDepartment = "YARN" | "FABRIC" | "WET_PROCESS" | "APPAREL";

export interface ResultPhoto {
 url: string;
 altText: string;
 urls: ImageUrls;
 publicId?: string;
}

export interface TopResult {
 id: string;
 entryType: TopResultEntryType;
 studentName: string;
 title: string;
 department: ResultDepartment;
 cohortId: string | null;
 batchLabel: string;
 levelTerm: string;
 rankLabel: string;
 gpa: string;
 note: string;
 photo: ResultPhoto | null;
 visibility: TopResultVisibility;
 isActive: boolean;
 displayOrder: number;
 postedBy: string;
 postedByRole: "ADMIN" | "CR";
 createdAt: string | null;
 updatedAt: string | null;
}

export interface TopResultsResponse {
 items: TopResult[];
}
