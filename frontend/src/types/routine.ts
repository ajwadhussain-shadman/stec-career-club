export type RoutineDayOfWeek =
  | "SAT"
  | "SUN"
  | "MON"
  | "TUE"
  | "WED"
  | "THU"
  | "FRI";

export type DailyScheduleStatus = "NOT_CONFIRMED" | "CONFIRMED" | "OFF_DAY";

export type DailyClassStatus =
  | "SCHEDULED"
  | "CANCELLED"
  | "ROOM_CHANGED"
  | "RESCHEDULED"
  | "EXTRA_CLASS";

export interface DailyClass {
  id: string;
  courseCode: string;
  courseName: string;
  teacherName: string;
  room: string;
  startTime: string;
  endTime: string;
  note: string;
  classStatus: DailyClassStatus;
}

export interface DailyDay {
  date: string;
  dayOfWeek: RoutineDayOfWeek;
  dayName: string;
  status: DailyScheduleStatus;
  classes: DailyClass[];
  offDayReason: string;
  generalNote: string;
  publishedAt: string | null;
  updatedAt: string | null;
  updatedByName: string;
  updatedByRole: "CR" | "ADMIN" | null;
}

export interface WeekDaySummary {
  date: string;
  dayOfWeek: RoutineDayOfWeek;
  status: DailyScheduleStatus;
}

export interface RoutineCohort {
  id: string;
  department: string;
  batchNumber: number;
  batchLabel: string;
  session: string;
  activeLevelTerm: string;
  isActive: boolean;
}

export interface RoutineDayView extends DailyDay {
  cohort: RoutineCohort;
  weekStart: string;
  weekEnd: string;
  weekDays: WeekDaySummary[];
  todayDate: string;
  tomorrowDate: string;
}

export interface GenericRoutineImage {
  url: string;
  altText: string;
}

export interface GenericRoutineDriveLink {
  driveType: "FILE" | "FOLDER" | "DOC" | "SHEET" | "SLIDES";
  driveId: string;
  resourceKey: string | null;
  embedUrl: string | null;
  openUrl: string;
  downloadUrl: string | null;
}

export interface GenericRoutine {
  image: GenericRoutineImage | null;
  driveUrl: string | null;
  driveLink: GenericRoutineDriveLink | null;
  label: string;
  note: string;
  updatedAt: string | null;
}

export interface GenericRoutineResponse {
  cohort?: RoutineCohort;
  genericRoutine: GenericRoutine;
}

export interface DailyCopyResponse {
  targetDate: string;
  source: "date" | "template";
  sourceDate: string | null;
  dayOfWeek: RoutineDayOfWeek | null;
  generalNote: string;
  classes: DailyClass[];
}

export interface TemplateSlot {
  id: string;
  dayOfWeek: RoutineDayOfWeek;
  startTime: string;
  endTime: string;
  courseCode: string;
  courseTitle: string;
  type: "THEORY" | "LAB" | "SEMINAR" | "TUTORIAL" | "OTHER";
  room: string;
  teacher: string;
  note: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}
