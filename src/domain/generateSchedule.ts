import { addDays, getDay, isMonday } from "date-fns";
import { parseIsoDate, toIsoDate } from "./dates";
import type { IsoDate, Program, Resume, ScheduledDay, Weekday } from "./types";

// date-fns getDay(): 0 = Sunday.
const WEEKDAY_BY_INDEX: Weekday[] = [
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
];

/**
 * Expands a program into one entry per program day from `startDate` (a Monday).
 * The calendar is fixed: missed workouts stay on their date. `resumes` insert
 * breaks: each moves its week, and every week after it, to a later Monday.
 */
export function generateSchedule(
  program: Program,
  startDate: IsoDate,
  resumes: readonly Resume[] = [],
): ScheduledDay[] {
  const days: ScheduledDay[] = [];
  weekStarts(program, startDate, resumes).forEach((monday, i) => {
    const week = i + 1;
    const phaseId = phaseForWeek(program, week).id;
    for (let d = 0; d < 7; d++) {
      const date = addDays(parseIsoDate(monday), d);
      days.push({
        date: toIsoDate(date),
        week,
        phaseId,
        dayKey: program.weeklySchedule[WEEKDAY_BY_INDEX[getDay(date)]!],
      });
    }
  });
  return days;
}

/** The Monday each program week starts on (index 0 = week 1). */
export function weekStarts(
  program: Program,
  startDate: IsoDate,
  resumes: readonly Resume[] = [],
): IsoDate[] {
  assertMonday(startDate, "Start date");
  const byWeek = new Map<number, IsoDate>();
  for (const r of resumes) {
    if (
      !Number.isInteger(r.week) ||
      r.week < 1 ||
      r.week > program.durationWeeks
    ) {
      throw new Error(`Resume week ${r.week} is outside the program`);
    }
    if (byWeek.has(r.week)) throw new Error(`Week ${r.week} resumes twice`);
    assertMonday(r.date, `Resume date for week ${r.week}`);
    byWeek.set(r.week, r.date);
  }

  const starts: IsoDate[] = [];
  for (let week = 1; week <= program.durationWeeks; week++) {
    const planned =
      week === 1
        ? startDate
        : toIsoDate(addDays(parseIsoDate(starts.at(-1)!), 7));
    const resumed = byWeek.get(week);
    if (resumed !== undefined && resumed < planned) {
      throw new Error(
        `Week ${week} can't resume on ${resumed}, before ${planned}`,
      );
    }
    starts.push(resumed ?? planned);
  }
  return starts;
}

/** A gap in the calendar: no program days from `from` to `to` (inclusive); `week` resumes after it. */
export type Pause = { from: IsoDate; to: IsoDate; week: number };

export function pausesIn(schedule: readonly ScheduledDay[]): Pause[] {
  const pauses: Pause[] = [];
  for (let i = 1; i < schedule.length; i++) {
    const prev = schedule[i - 1]!;
    const day = schedule[i]!;
    const expected = toIsoDate(addDays(parseIsoDate(prev.date), 1));
    if (day.date !== expected) {
      pauses.push({
        from: expected,
        to: toIsoDate(addDays(parseIsoDate(day.date), -1)),
        week: day.week,
      });
    }
  }
  return pauses;
}

/** The latest program week that has started by `date`; 0 before the program. */
export function weekOn(
  schedule: readonly ScheduledDay[],
  date: IsoDate,
): number {
  return schedule.findLast((d) => d.date <= date)?.week ?? 0;
}

export function phaseForWeek(program: Program, week: number) {
  const phase = program.phases.find(
    (p) => week >= p.weeks.from && week <= p.weeks.to,
  );
  if (!phase) throw new Error(`No phase covers week ${week}`);
  return phase;
}

function assertMonday(date: IsoDate, what: string) {
  if (!isMonday(parseIsoDate(date))) {
    throw new Error(`${what} ${date} is not a Monday`);
  }
}
