import { describe, expect, it } from "vitest";
import { wolverine } from "@/domain/__tests__/fixtures";
import { LocalStorageRepository } from "../localStorageRepository";
import { resumeProgram, startProgram } from "../programs";
import type { Draft, SwapRecord } from "../records";

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

const { program } = wolverine();

async function setup() {
  const repo = new LocalStorageRepository({ storage: new MemoryStorage() });
  const enrollment = await startProgram(repo, program, "2026-10-19");
  await repo.saveSession({
    id: "s1",
    enrollmentId: enrollment.id,
    date: "2026-10-27",
    performedOn: null,
    week: 2,
    phaseId: "phase_1",
    dayKey: "lower_a",
    status: "completed",
    cardioDone: false,
    notes: null,
    startedAt: null,
    finishedAt: null,
  });
  const swap = (id: string, fromDate: string, replacementExerciseId: string): Draft<SwapRecord> => ({
    id,
    enrollmentId: enrollment.id,
    phaseId: "phase_1",
    dayKey: "upper_a",
    plannedExerciseId: "planned",
    replacementExerciseId,
    fromDate,
  });
  return { repo, enrollment, swap };
}

describe("resumeProgram", () => {
  it("stores the break and moves swaps on moved days with them", async () => {
    const { repo, enrollment, swap } = await setup();
    await repo.saveSwap(swap("early", "2026-10-19", "a")); // week 1: stays
    await repo.saveSwap(swap("late", "2026-11-09", "b")); // week 4 Monday

    const result = await resumeProgram(repo, enrollment, program, 3, "2026-11-30");
    expect(result).toEqual({ ok: true });

    const active = await repo.getActiveEnrollment();
    expect(active).toMatchObject({ id: enrollment.id, resumes: [{ week: 3, date: "2026-11-30" }] });
    const swaps = Object.fromEntries((await repo.listSwaps(enrollment.id)).map((s) => [s.id, s.fromDate]));
    expect(swaps).toEqual({ early: "2026-10-19", late: "2026-12-07" });
  });

  it("refuses to move weeks with sessions and changes nothing", async () => {
    const { repo, enrollment } = await setup();
    const result = await resumeProgram(repo, enrollment, program, 2, "2026-11-30");
    expect(result.ok).toBe(false);
    expect((await repo.getActiveEnrollment())?.resumes).toBeUndefined();
  });
});

describe("moveSwap", () => {
  it("merges into a swap already starting on the target date", async () => {
    const { repo, enrollment, swap } = await setup();
    await repo.saveSwap(swap("x", "2026-11-09", "b"));
    await repo.saveSwap(swap("y", "2026-11-16", "c"));
    await repo.moveSwap("x", "2026-11-16");
    expect(await repo.listSwaps(enrollment.id)).toEqual([
      expect.objectContaining({ id: "y", fromDate: "2026-11-16", replacementExerciseId: "b" }),
    ]);
  });
});
