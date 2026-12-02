import { generateSchedule } from "@/domain/generateSchedule";
import { planResume, remapDate } from "@/domain/resume";
import type { IsoDate, Program } from "@/domain/types";
import { newId } from "./ids";
import type { EnrollmentRecord } from "./records";
import type { Repository } from "./repository";

/**
 * Enrolls in `program` from `startDate` (a Monday), making it the active
 * enrollment. Programs are immutable once stored, so an existing copy is
 * reused only if it is identical; otherwise a new program row is created.
 */
export async function startProgram(
  repo: Repository,
  program: Program,
  startDate: string,
): Promise<EnrollmentRecord> {
  const json = JSON.stringify(program);
  const existing = (await repo.listPrograms()).find(
    (p) => p.slug === program.id && JSON.stringify(p.json) === json,
  );
  const stored =
    existing ??
    (await repo.saveProgram({ id: newId(), slug: program.id, name: program.name, json: program }));

  return repo.saveEnrollment({ id: newId(), programId: stored.id, startDate, isActive: true });
}

/**
 * Pauses the active program: `week` and everything after it moves to start on
 * `date` (a Monday). Logged sessions keep their dates; swaps set for moved
 * days move with them, so they still start on the same program day.
 */
export async function resumeProgram(
  repo: Repository,
  enrollment: EnrollmentRecord,
  program: Program,
  week: number,
  date: IsoDate,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const resumes = enrollment.resumes ?? [];
  const plan = planResume({
    program,
    startDate: enrollment.startDate,
    resumes,
    sessions: await repo.listSessions(enrollment.id),
    week,
    date,
  });
  if (!plan.ok) return plan;

  const before = generateSchedule(program, enrollment.startDate, resumes);
  const after = generateSchedule(program, enrollment.startDate, plan.resumes);
  const moves = (await repo.listSwaps(enrollment.id))
    .map((s) => ({ id: s.id, from: s.fromDate, to: remapDate(before, after, s.fromDate) }))
    .filter((m) => m.to !== m.from);
  // Move the furthest first in the direction of travel, so no swap lands on
  // a date another swap is about to leave.
  const later = moves.some((m) => m.to > m.from);
  moves.sort((a, b) => (later ? b.from.localeCompare(a.from) : a.from.localeCompare(b.from)));
  for (const m of moves) await repo.moveSwap(m.id, m.to);

  const { id, programId, startDate, isActive } = enrollment;
  await repo.saveEnrollment({ id, programId, startDate, isActive, resumes: plan.resumes });
  return { ok: true };
}
