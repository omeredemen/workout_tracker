import type { ExerciseSwap, IsoDate, Program, Resume, SetLog } from "@/domain/types";

/** ISO 8601 timestamp. */
export type Timestamp = string;

type Row = {
  id: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  /** Soft delete, so deletions can sync. */
  deletedAt: Timestamp | null;
};

export type ProgramRecord = Row & {
  slug: string;
  name: string;
  /** Validated program; never changed after import. */
  json: Program;
};

export type EnrollmentRecord = Row & {
  programId: string;
  /** Always a Monday. */
  startDate: IsoDate;
  isActive: boolean;
  /**
   * Breaks in the program ("Resume from week N on …"). Absent or null = none:
   * rows saved before this field existed don't have it.
   */
  resumes?: Resume[] | null;
};

export type SwapRecord = Row & ExerciseSwap & { enrollmentId: string };

/** "planned": the row exists only for cardio or notes; the workout hasn't started. */
export type SessionStatus = "planned" | "in_progress" | "completed" | "skipped";

export type SessionRecord = Row & {
  enrollmentId: string;
  /** The calendar day this workout is planned for (the natural key). */
  date: IsoDate;
  /**
   * The day it's actually done, when moved with "Do it today"; null = on `date`.
   * Rows saved before this field existed don't have it, so read it via `performedDate`.
   */
  performedOn: IsoDate | null;
  week: number;
  phaseId: string;
  dayKey: string | null;
  status: SessionStatus;
  cardioDone: boolean;
  notes: string | null;
  startedAt: Timestamp | null;
  finishedAt: Timestamp | null;
};

export type SetLogRecord = Row & SetLog;

export type BodyMetricRecord = Row & {
  date: IsoDate;
  weightKg: number | null;
  waistCm: number | null;
  neckCm: number | null;
};

/** What callers pass to a save: the repository fills in the timestamps. */
export type Draft<T extends Row> = Omit<T, "createdAt" | "updatedAt" | "deletedAt">;
