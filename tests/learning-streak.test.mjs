import assert from "node:assert/strict";
import test from "node:test";
import { getLearningStreak, milestoneReached, streakXp, weekKey } from "../lib/learningStreak.ts";
import { getLessonOfWeek } from "../lib/wisdom.ts";
import { pickReminder } from "../lib/reminders.ts";

const at = (y, m, d, h = 10) => new Date(y, m - 1, d, h).toISOString();
const NOW = new Date(2026, 11, 10, 20); // Thu 10 Dec 2026, evening (week of Mon 7 Dec)

test("weeks start on Monday", () => {
  assert.equal(weekKey(new Date(2026, 11, 7)), "2026-12-07"); // Monday
  assert.equal(weekKey(new Date(2026, 11, 13, 23)), "2026-12-07"); // Sunday night
  assert.equal(weekKey(new Date(2026, 11, 14)), "2026-12-14");
});

test("streak counts consecutive weeks ending this week; several lessons in a week count once", () => {
  const s = getLearningStreak([at(2026, 11, 24), at(2026, 12, 1), at(2026, 12, 3), at(2026, 12, 8)], NOW);
  assert.equal(s.current, 3);
  assert.equal(s.doneThisWeek, true);
  assert.equal(s.atRisk, false);
  assert.equal(s.nextMilestone, 4);
});

test("last week still keeps the streak alive until this week ends (at risk)", () => {
  const s = getLearningStreak([at(2026, 11, 26), at(2026, 12, 6)], NOW);
  assert.equal(s.current, 2);
  assert.equal(s.doneThisWeek, false);
  assert.equal(s.atRisk, true);
  assert.equal(s.daysLeft, 4); // Thu, Fri, Sat, Sun
});

test("a missed week resets the streak but keeps the best", () => {
  const s = getLearningStreak([at(2026, 11, 2), at(2026, 11, 9), at(2026, 11, 16), at(2026, 11, 23)], NOW);
  assert.equal(s.current, 0);
  assert.equal(s.best, 4);
  assert.equal(s.atRisk, false);
  assert.equal(getLearningStreak([], NOW).current, 0);
});

test("the row shows the last 8 weeks with this week last", () => {
  const s = getLearningStreak([at(2026, 12, 10), at(2026, 10, 20)], NOW);
  assert.equal(s.weeks.length, 8);
  assert.equal(s.weeks[7].current, true);
  assert.equal(s.weeks[7].done, true);
  assert.equal(s.weeks[0].key, "2026-10-19");
  assert.equal(s.weeks[0].done, true);
});

test("streaks cross year ends", () => {
  const s = getLearningStreak([at(2026, 12, 23), at(2026, 12, 30), at(2027, 1, 5)], new Date(2027, 0, 6, 12));
  assert.equal(s.current, 3);
});

test("milestones and XP (best ever, capped at a year)", () => {
  assert.equal(milestoneReached(4), 4);
  assert.equal(milestoneReached(5), null);
  assert.equal(streakXp(10), 100);
  assert.equal(streakXp(400), 520);
});

test("the lesson stays the same all week and changes on Monday", () => {
  const ids = [7, 8, 9, 10, 11, 12, 13].map(d => getLessonOfWeek(new Date(2026, 11, d)).id);
  assert.equal(new Set(ids).size, 1);
  assert.notEqual(getLessonOfWeek(new Date(2026, 11, 14)).id, ids[0]);
});

test("streak reminder: from Saturday, once a week, only if this week's lesson is not done", () => {
  const base = { today: { year: 2026, month: 12, day: 19 }, loggedThisMonth: true, streak: 0, daysSincePortfolioUpdate: null, daysSinceLaterUpdate: null, market: null, sent: new Set() };
  const learning = { streak: 3, doneThisWeek: false, daysLeft: 2, week: "2026-12-14" };
  assert.equal(pickReminder({ ...base, learning })?.kind, "learn-streak");
  assert.equal(pickReminder({ ...base, learning: { ...learning, daysLeft: 4 } }), null); // too early in the week
  assert.equal(pickReminder({ ...base, learning: { ...learning, streak: 0 } }), null);
  assert.equal(pickReminder({ ...base, learning: { ...learning, doneThisWeek: true } }), null);
  assert.equal(pickReminder({ ...base, learning, sent: new Set(["learn-streak:2026-12-14"]) }), null);
  // a month-log reminder still wins on the 2nd
  assert.equal(pickReminder({ ...base, today: { year: 2026, month: 12, day: 2 }, loggedThisMonth: false, learning })?.kind, "log-start");
});
