import { describe, expect, it } from "vitest";
import { generateSchedule } from "../generateSchedule";
import {
  earliestResumeDate,
  firstMovableWeek,
  planResume,
  remapDate,
} from "../resume";
import { wolverine } from "./fixtures";

const { program } = wolverine();
const START = "2026-10-19";
const base = {
  program,
  startDate: START,
  resumes: [],
  sessions: [{ week: 1 }, { week: 2 }],
};

describe("firstMovableWeek", () => {
  it("is the week after the last one with a session", () => {
    expect(firstMovableWeek([])).toBe(1);
    expect(firstMovableWeek([{ week: 2 }, { week: 1 }])).toBe(3);
  });
});

describe("earliestResumeDate", () => {
  it("is where the week starts, keeping earlier breaks only", () => {
    expect(earliestResumeDate(program, START, [], 3)).toBe("2026-11-02");
    const resumes = [
      { week: 3, date: "2026-11-16" },
      { week: 5, date: "2026-12-14" },
    ];
    expect(earliestResumeDate(program, START, resumes, 4)).toBe("2026-11-23");
    expect(earliestResumeDate(program, START, resumes, 5)).toBe("2026-11-30");
    expect(earliestResumeDate(program, START, resumes, 3)).toBe("2026-11-02");
  });
});

describe("planResume", () => {
  it("adds a break", () => {
    expect(planResume({ ...base, week: 3, date: "2026-11-30" })).toEqual({
      ok: true,
      resumes: [{ week: 3, date: "2026-11-30" }],
    });
  });

  it("replaces breaks for the same or later weeks and keeps earlier ones", () => {
    const resumes = [
      { week: 2, date: "2026-11-02" },
      { week: 4, date: "2026-12-07" },
    ];
    expect(
      planResume({
        ...base,
        sessions: [{ week: 1 }],
        resumes,
        week: 3,
        date: "2026-11-23",
      }),
    ).toEqual({
      ok: true,
      resumes: [
        { week: 2, date: "2026-11-02" },
        { week: 3, date: "2026-11-23" },
      ],
    });
  });

  it("removes the break when resuming on the earliest date", () => {
    expect(
      planResume({
        ...base,
        resumes: [{ week: 3, date: "2026-11-30" }],
        week: 3,
        date: "2026-11-02",
      }),
    ).toEqual({ ok: true, resumes: [] });
  });

  it("refuses weeks with logged sessions", () => {
    const plan = planResume({ ...base, week: 2, date: "2026-11-30" });
    expect(plan).toEqual({
      ok: false,
      error: "Week 2 already has workouts logged; pick week 3 or later.",
    });
  });

  it("refuses when every week has sessions", () => {
    const plan = planResume({
      ...base,
      sessions: [{ week: 12 }],
      week: 12,
      date: "2027-02-01",
    });
    expect(plan.ok).toBe(false);
  });

  it("refuses dates that aren't Mondays or come too early, and weeks outside the program", () => {
    expect(planResume({ ...base, week: 3, date: "2026-12-01" }).ok).toBe(false);
    expect(planResume({ ...base, week: 3, date: "2026-10-26" })).toEqual({
      ok: false,
      error: "Week 3 can't start before 2026-11-02.",
    });
    expect(planResume({ ...base, week: 13, date: "2027-02-01" }).ok).toBe(
      false,
    );
  });
});

describe("remapDate", () => {
  const before = generateSchedule(program, START);
  const after = generateSchedule(program, START, [
    { week: 3, date: "2026-11-30" },
  ]);

  it("maps a date to the same program day on the new calendar", () => {
    expect(remapDate(before, after, "2026-10-27")).toBe("2026-10-27");
    expect(remapDate(before, after, "2026-11-04")).toBe("2026-12-02");
  });

  it("leaves dates outside the old calendar alone", () => {
    expect(remapDate(before, after, "2025-01-01")).toBe("2025-01-01");
  });
});
