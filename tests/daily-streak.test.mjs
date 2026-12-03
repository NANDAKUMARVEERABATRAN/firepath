import assert from "node:assert/strict";
import test from "node:test";
import { getDailyStreak, milestoneReached, streakXp } from "../lib/dailyStreak.ts";
import { pickReminder } from "../lib/reminders.ts";

const at = (y, m, d, h = 10) => new Date(y, m - 1, d, h).toISOString();
const NOW = new Date(2026, 11, 10, 20); // 10 Dec, evening

test("streak counts consecutive days ending today", () => {
  const s = getDailyStreak([at(2026, 12, 8), at(2026, 12, 9), at(2026, 12, 10), at(2026, 12, 10, 21)], NOW);
  assert.equal(s.current, 3);
  assert.equal(s.doneToday, true);
  assert.equal(s.atRisk, false);
  assert.equal(s.nextMilestone, 7);
});

test("yesterday still keeps the streak alive until today ends (at risk)", () => {
  const s = getDailyStreak([at(2026, 12, 7), at(2026, 12, 8), at(2026, 12, 9)], NOW);
  assert.equal(s.current, 3);
  assert.equal(s.doneToday, false);
  assert.equal(s.atRisk, true);
});

test("a missed day resets the streak but keeps the best", () => {
  const s = getDailyStreak([at(2026, 12, 1), at(2026, 12, 2), at(2026, 12, 3), at(2026, 12, 4), at(2026, 12, 8)], NOW);
  assert.equal(s.current, 0);
  assert.equal(s.best, 4);
  assert.equal(s.atRisk, false);
  assert.equal(getDailyStreak([], NOW).current, 0);
});

test("the week row shows the last 7 days with today last", () => {
  const s = getDailyStreak([at(2026, 12, 10), at(2026, 12, 4)], NOW);
  assert.equal(s.week.length, 7);
  assert.equal(s.week[6].today, true);
  assert.equal(s.week[6].done, true);
  assert.equal(s.week[0].key, "2026-12-04");
  assert.equal(s.week[0].done, true);
});

test("streaks cross month and year ends", () => {
  const s = getDailyStreak([at(2026, 12, 30), at(2026, 12, 31), at(2027, 1, 1)], new Date(2027, 0, 1, 12));
  assert.equal(s.current, 3);
});

test("milestones and XP (best ever, capped)", () => {
  assert.equal(milestoneReached(7), 7);
  assert.equal(milestoneReached(8), null);
  assert.equal(streakXp(10), 50);
  assert.equal(streakXp(400), 500);
});

test("streak reminder: only 2+ day streaks not done today, lowest priority, once a day", () => {
  const base = { today: { year: 2026, month: 12, day: 16 }, loggedThisMonth: true, streak: 0, daysSincePortfolioUpdate: null, daysSinceLaterUpdate: null, market: null, sent: new Set() };
  assert.equal(pickReminder({ ...base, learning: { streak: 5, doneToday: false } })?.kind, "learn-streak");
  assert.equal(pickReminder({ ...base, learning: { streak: 1, doneToday: false } }), null);
  assert.equal(pickReminder({ ...base, learning: { streak: 5, doneToday: true } }), null);
  assert.equal(pickReminder({ ...base, learning: { streak: 5, doneToday: false }, sent: new Set(["learn-streak:2026-12-16"]) }), null);
  // a month-log reminder still wins on the 2nd
  assert.equal(pickReminder({ ...base, today: { year: 2026, month: 12, day: 2 }, loggedThisMonth: false, learning: { streak: 5, doneToday: false } })?.kind, "log-start");
});
