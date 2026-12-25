import type { ResultDepartment } from "@/types/results";

export const RESULT_DEPARTMENT_LABELS: Record<ResultDepartment, string> = {
 YARN: "Yarn",
 FABRIC: "Fabric",
 WET_PROCESS: "Wet Process",
 APPAREL: "Apparel",
};

export const RESULT_DEPARTMENT_OPTIONS: Array<{
 value: "ALL" | ResultDepartment;
 label: string;
}> = [
 { value: "ALL", label: "All" },
 { value: "YARN", label: "Yarn" },
 { value: "FABRIC", label: "Fabric" },
 { value: "WET_PROCESS", label: "Wet Process" },
 { value: "APPAREL", label: "Apparel" },
];

export function resultDepartmentLabel(value: string): string {
 return RESULT_DEPARTMENT_LABELS[value as ResultDepartment] ?? value;
}

export function resultVisibilityLabel(value: string): string {
 return value === "STUDENTS_ONLY" ? "Approved Students Only" : "Everyone on Website";
}
