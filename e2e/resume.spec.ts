import { expect, test } from "@playwright/test";

test("a late program can be paused and resumed from a later week", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-10-19T10:00:00") });
  await page.goto("/programs");
  await page.getByRole("button", { name: "Start program" }).click();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();

  // A month later (Wed 18 Nov), with weeks 1–2 behind us: resume week 3 next Monday.
  await page.clock.setSystemTime(new Date("2026-11-18T10:00:00"));
  await page.goto("/programs");
  await page.getByRole("button", { name: "Move remaining weeks" }).click();
  await page.getByLabel("Next week to do").selectOption("3");
  await page.getByRole("button", { name: "Next week" }).click();
  await expect(
    page.getByText("Week 3 starts Monday 23 November"),
  ).toBeVisible();
  await expect(page.getByText("Paused from Mon 2 Nov.")).toBeVisible();
  await page.getByRole("button", { name: "Move to Mon 23 Nov" }).click();
  await expect(
    page.getByText("Paused Mon 2 Nov – Sun 22 Nov, week 3 resumed after"),
  ).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "On a break" })).toBeVisible();
  await expect(
    page.getByText("Week 3 of 12 starts Monday 23 November."),
  ).toBeVisible();

  await page.goto("/calendar");
  await expect(
    page.getByRole("heading", { name: "November 2026" }),
  ).toBeVisible();
  await expect(page.getByText("Paused")).toHaveCount(3);
  await expect(page.getByLabel("Monday 23 November, Planned")).toBeVisible();
  await expect(page.getByText("Week 3 ·")).toBeVisible();
});
