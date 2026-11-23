import { describe, expect, it } from "vitest";
import { dayStatus, isMoved, movedTo, performedDate } from "../dayStatus";

const today = "2026-10-21";
const workout = (date: string) => ({ date, dayKey: "upper_a" });

describe("dayStatus", () => {
  it("marks rest days as rest, whatever the date", () => {
    expect(dayStatus({ date: "2026-10-01", dayKey: null }, null, today)).toBe(
      "rest",
    );
  });

  it("uses the session status when there is one", () => {
    expect(
      dayStatus(workout("2026-10-19"), { status: "completed" }, today),
    ).toBe("completed");
    expect(dayStatus(workout("2026-10-19"), { status: "skipped" }, today)).toBe(
      "skipped",
    );
    expect(
      dayStatus(workout("2026-10-21"), { status: "in_progress" }, today),
    ).toBe("in_progress");
  });

  it("treats a planned session (cardio only) like no session", () => {
    expect(dayStatus(workout("2026-10-20"), { status: "planned" }, today)).toBe(
      "missed",
    );
    expect(dayStatus(workout("2026-10-22"), { status: "planned" }, today)).toBe(
      "planned",
    );
  });

  it("marks past workouts without a session as missed, and today/future as planned", () => {
    expect(dayStatus(workout("2026-10-20"), null, today)).toBe("missed");
    expect(dayStatus(workout("2026-10-21"), null, today)).toBe("planned");
    expect(dayStatus(workout("2026-10-22"), undefined, today)).toBe("planned");
  });
});

describe("moved workouts", () => {
  const moved = {
    date: "2026-10-19",
    performedOn: "2026-10-21",
    status: "completed" as const,
  };

  it("marks the planned day as moved, whatever happened on the new day", () => {
    expect(dayStatus(workout("2026-10-19"), moved, today)).toBe("moved");
    expect(
      dayStatus(workout("2026-10-19"), { ...moved, status: "planned" }, today),
    ).toBe("moved");
  });

  it("treats performedOn equal to the planned date as not moved", () => {
    const same = { ...moved, performedOn: "2026-10-19" };
    expect(dayStatus(workout("2026-10-19"), same, today)).toBe("completed");
    expect(isMoved(same)).toBe(false);
    expect(performedDate(same)).toBe("2026-10-19");
  });

  it("gives the actual date of a session", () => {
    expect(performedDate(moved)).toBe("2026-10-21");
    expect(performedDate({ date: "2026-10-19", performedOn: null })).toBe(
      "2026-10-19",
    );
    expect(performedDate({ date: "2026-10-19" })).toBe("2026-10-19");
  });

  it("lists the workouts moved to a day, oldest planned first", () => {
    const sessions = [
      { date: "2026-10-20", performedOn: "2026-10-21" },
      { date: "2026-10-21", performedOn: null },
      { date: "2026-10-19", performedOn: "2026-10-21" },
      { date: "2026-10-16", performedOn: "2026-10-17" },
    ];
    expect(movedTo(sessions, "2026-10-21").map((s) => s.date)).toEqual([
      "2026-10-19",
      "2026-10-20",
    ]);
  });
});
