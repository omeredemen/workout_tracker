import type { IsoDate, ScheduledDay } from "./types";

export type DayStatus =
  | "rest"
  | "completed"
  | "skipped"
  | "in_progress"
  | "missed"
  | "planned"
  | "moved";

type SessionStatus = "planned" | "in_progress" | "completed" | "skipped";

/** A session as far as dates are concerned: planned on `date`, done on `performedOn` if moved. */
export type DatedSession = {
  date: IsoDate;
  /** Set when the workout is done on another day than planned; null/absent = on `date`. */
  performedOn?: IsoDate | null;
};

/** The date a workout is (or was) actually done: its planned date unless it was moved. */
export function performedDate(session: DatedSession): IsoDate {
  return session.performedOn ?? session.date;
}

/** True when the workout was moved to another day than the one it's planned for. */
export function isMoved(session: DatedSession | null | undefined): boolean {
  return !!session?.performedOn && session.performedOn !== session.date;
}

/** Workouts planned for other days but moved to `date`, in planned order. */
export function movedTo<S extends DatedSession>(
  sessions: S[],
  date: IsoDate,
): S[] {
  return sessions
    .filter((s) => isMoved(s) && s.performedOn === date)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** How a scheduled day looks on the calendar, given its session (if any) and today's date. */
export function dayStatus(
  day: Pick<ScheduledDay, "date" | "dayKey">,
  session:
    ({ status: SessionStatus } & Partial<DatedSession>) | null | undefined,
  today: IsoDate,
): DayStatus {
  if (day.dayKey === null) return "rest";
  // Done on another day: that day shows it; the planned day just says "moved".
  if (session?.performedOn && session.performedOn !== day.date) return "moved";
  // A "planned" session only holds cardio or notes; the workout itself hasn't started.
  if (session && session.status !== "planned") return session.status;
  return day.date < today ? "missed" : "planned";
}
