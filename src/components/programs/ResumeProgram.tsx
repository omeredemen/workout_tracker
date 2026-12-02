"use client";

import { startOfWeek } from "date-fns";
import { useCallback, useState } from "react";
import { parseIsoDate, toIsoDate } from "@/domain/dates";
import { generateSchedule, pausesIn } from "@/domain/generateSchedule";
import {
  earliestResumeDate,
  firstMovableWeek,
  planResume,
} from "@/domain/resume";
import type { IsoDate } from "@/domain/types";
import { useRepoQuery, useToday, type ActiveProgram } from "@/data/hooks";
import { resumeProgram } from "@/data/programs";
import type { Repository } from "@/data/repository";
import { useRepository } from "@/data/RepositoryProvider";
import { formatLongDate, formatShortDate } from "@/lib/format";
import { button, card } from "@/components/ui/styles";
import { StartDatePicker } from "./StartDatePicker";

/** "Took a break?": moves the weeks not started yet to a later Monday. */
export function ResumeProgram({ active }: { active: ActiveProgram }) {
  const { enrollment, schedule } = active;
  const sessions = useRepoQuery(
    useCallback(
      (repo: Repository) => repo.listSessions(enrollment.id),
      [enrollment.id],
    ),
  );
  const pauses = pausesIn(schedule);
  const [open, setOpen] = useState(false);

  return (
    <section className={`${card} flex flex-col gap-3`}>
      <div>
        <h3 className="font-semibold">Took a break?</h3>
        <p className="text-muted text-sm">
          Move the weeks you haven&apos;t started to a later date. Logged
          workouts stay where they are.
        </p>
      </div>
      {pauses.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {pauses.map((p) => (
            <li key={p.from}>
              Paused {formatShortDate(p.from)} – {formatShortDate(p.to)}, week{" "}
              {p.week} resumed after
            </li>
          ))}
        </ul>
      )}
      {!open ? (
        <button
          type="button"
          className={`${button.secondary} w-full`}
          onClick={() => setOpen(true)}
          disabled={sessions.status !== "ready"}
        >
          Move remaining weeks
        </button>
      ) : sessions.status === "ready" ? (
        <ResumeForm
          active={active}
          movable={firstMovableWeek(sessions.data)}
          sessions={sessions.data}
          onDone={() => setOpen(false)}
        />
      ) : null}
    </section>
  );
}

function ResumeForm({
  active,
  movable,
  sessions,
  onDone,
}: {
  active: ActiveProgram;
  movable: number;
  sessions: { week: number }[];
  onDone: () => void;
}) {
  const repo = useRepository();
  const today = useToday();
  const { enrollment, program } = active;
  const resumes = enrollment.resumes ?? [];
  const thisMonday = toIsoDate(
    startOfWeek(parseIsoDate(today), { weekStartsOn: 1 }),
  );
  const earliestFor = (week: number) =>
    earliestResumeDate(program, enrollment.startDate, resumes, week);
  const latest = (a: IsoDate, b: IsoDate) => (a > b ? a : b);

  const [week, setWeek] = useState(movable);
  const [date, setDate] = useState(() =>
    movable <= program.durationWeeks
      ? latest(thisMonday, earliestFor(movable))
      : thisMonday,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (movable > program.durationWeeks) {
    return (
      <p className="text-muted text-sm">
        Every week already has workouts logged, so there&apos;s nothing left to
        move.
      </p>
    );
  }

  const plan = planResume({
    program,
    startDate: enrollment.startDate,
    resumes,
    sessions,
    week,
    date,
  });
  const earliest = earliestFor(week);
  const end = plan.ok
    ? generateSchedule(program, enrollment.startDate, plan.resumes).at(-1)!.date
    : null;
  const unchanged =
    plan.ok && JSON.stringify(plan.resumes) === JSON.stringify(resumes);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const result = await resumeProgram(repo, enrollment, program, week, date);
      if (result.ok) onDone();
      else setError(result.error);
    } finally {
      setSaving(false);
    }
  }

  const weeks = Array.from(
    { length: program.durationWeeks - movable + 1 },
    (_, i) => movable + i,
  );

  return (
    <div className="flex flex-col gap-4">
      <label className="text-muted flex flex-col gap-1 text-sm">
        Next week to do
        <select
          value={week}
          onChange={(e) => {
            const w = Number(e.target.value);
            setWeek(w);
            setDate((d) => latest(d, earliestFor(w)));
          }}
          className="border-border bg-background text-foreground h-12 rounded-xl border px-3 text-base"
        >
          {weeks.map((w) => (
            <option key={w} value={w}>
              Week {w}
              {w === movable ? " (first without logged workouts)" : ""}
            </option>
          ))}
        </select>
      </label>
      <StartDatePicker value={date} onChange={setDate} week={week} />
      {plan.ok ? (
        <p className="text-muted text-sm">
          {date === earliest
            ? `No break: week ${week} follows straight on.`
            : `Paused from ${formatShortDate(earliest)}.`}{" "}
          Program ends {formatShortDate(end!)}.
        </p>
      ) : (
        <p className="text-danger text-sm" role="alert">
          {date < earliest
            ? `Week ${week} can't start before ${formatLongDate(earliest)}.`
            : plan.error}
        </p>
      )}
      {error && (
        <p className="text-danger text-sm" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className={button.primary}
        onClick={save}
        disabled={!plan.ok || unchanged || saving}
      >
        Move to {formatShortDate(date)}
      </button>
      <button type="button" className={button.ghost} onClick={onDone}>
        Cancel
      </button>
    </div>
  );
}
