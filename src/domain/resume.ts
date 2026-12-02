import { isMonday } from "date-fns";
import { parseIsoDate } from "./dates";
import { weekStarts } from "./generateSchedule";
import type { IsoDate, Program, Resume, ScheduledDay } from "./types";

/**
 * The first week that can be moved: the one after the last week with any
 * session (logged, skipped or just cardio). Moving a week with sessions would
 * leave them on dates the program no longer covers.
 */
export function firstMovableWeek(
  sessions: readonly { week: number }[],
): number {
  return Math.max(0, ...sessions.map((s) => s.week)) + 1;
}

/** The earliest Monday `week` can start on, keeping every break before it. */
export function earliestResumeDate(
  program: Program,
  startDate: IsoDate,
  resumes: readonly Resume[],
  week: number,
): IsoDate {
  const kept = resumes.filter((r) => r.week < week);
  return weekStarts(program, startDate, kept)[week - 1]!;
}

export type ResumePlan =
  { ok: true; resumes: Resume[] } | { ok: false; error: string };

/**
 * Moves `week` and the rest of the program to start on `date` (a Monday).
 * Breaks set earlier for this or later weeks are replaced. Resuming on the
 * earliest possible date removes the break.
 */
export function planResume(input: {
  program: Program;
  startDate: IsoDate;
  resumes: readonly Resume[];
  sessions: readonly { week: number }[];
  week: number;
  date: IsoDate;
}): ResumePlan {
  const { program, startDate, resumes, sessions, week, date } = input;
  if (!Number.isInteger(week) || week < 1 || week > program.durationWeeks) {
    return {
      ok: false,
      error: `Pick a week from 1 to ${program.durationWeeks}.`,
    };
  }
  const movable = firstMovableWeek(sessions);
  if (movable > program.durationWeeks) {
    return { ok: false, error: "Every week already has workouts logged." };
  }
  if (week < movable) {
    return {
      ok: false,
      error: `Week ${week} already has workouts logged; pick week ${movable} or later.`,
    };
  }
  if (!isMonday(parseIsoDate(date))) {
    return { ok: false, error: "Weeks start on a Monday." };
  }
  const earliest = earliestResumeDate(program, startDate, resumes, week);
  if (date < earliest) {
    return {
      ok: false,
      error: `Week ${week} can't start before ${earliest}.`,
    };
  }
  const kept = resumes.filter((r) => r.week < week);
  return {
    ok: true,
    resumes: date === earliest ? kept : [...kept, { week, date }],
  };
}

/**
 * Where a date of the old calendar lands on the new one: the same program day.
 * Dates outside the old calendar are returned unchanged.
 */
export function remapDate(
  from: readonly ScheduledDay[],
  to: readonly ScheduledDay[],
  date: IsoDate,
): IsoDate {
  const i = from.findIndex((d) => d.date === date);
  return (i >= 0 ? to[i]?.date : undefined) ?? date;
}
