import { api } from "@/lib/api";
import type {
 ActiveCohortsResponse,
 CohortOption,
 DepartmentValue,
} from "@/types/api";

export const DEPARTMENT_ORDER: DepartmentValue[] = [
 "YARN",
 "FABRIC",
 "WET_PROCESS",
 "APPAREL",
];

export async function fetchActiveCohorts(): Promise<CohortOption[]> {
 const response = await api.get<ActiveCohortsResponse>("/public/cohorts");
 return response.items ?? [];
}

export function departmentsFromCohorts(cohorts: CohortOption[]): DepartmentValue[] {
 return DEPARTMENT_ORDER.filter((department) =>
  cohorts.some((cohort) => cohort.department === department),
 );
}

export function cohortsForDepartment(
 cohorts: CohortOption[],
 department: string,
): CohortOption[] {
 return cohorts
  .filter((cohort) => cohort.department === department)
  .sort((a, b) => a.batchNumber - b.batchNumber);
}

export function cohortOptionLabel(cohort: CohortOption): string {
 const level = cohort.activeLevelTerm.trim();
 return level ? `${cohort.batchLabel} — ${level}` : cohort.batchLabel;
}
