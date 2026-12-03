import assert from "node:assert/strict";
import test from "node:test";
import { familyMonths, familyPlan, familyStreak, privateShare } from "../lib/household.ts";
import { getXp } from "../lib/freedomPath.ts";

const NOW = new Date(2026, 11, 15); // Dec 2026
const share = (over = {}) => ({
  amounts: true, currency: "INR", age: 35, portfolio: 3000000, netWorth: 5000000, investing: 30000, targetExpenses: 80000,
  withdrawalRate: 3.5, realRate: 4, fireProgress: 10, yearsToFire: 20, score: 60, xp: 1200, rank: "Habit Builder", streak: 3,
  loggedMonths: ["2026-12-01", "2026-11-01", "2026-10-01"], ...over,
});
const member = (name, data, over = {}) => ({ user_id: name, display_name: name, share_amounts: true, data, updated_at: null, ...over });

test("family spending entered once is not double-counted; separate spending is added", () => {
  const a = member("Asha", share()), b = member("Ravi", share({ targetExpenses: 80000, portfolio: 2000000, investing: 20000 }));
  const fam = familyPlan([a, b], "family", NOW);
  assert.equal(fam.targetExpenses, 80000);
  assert.equal(fam.fireTarget, (80000 * 12) / 0.035);
  assert.equal(fam.portfolio, 5000000);
  assert.equal(fam.investing, 50000);
  assert.equal(fam.ready, true);
  assert.equal(familyPlan([a, b], "separate", NOW).targetExpenses, 160000);
});

test("together is faster than the fastest member alone, and gives a year", () => {
  const fam = familyPlan([member("Asha", share()), member("Ravi", share({ yearsToFire: 25 }))], "family", NOW);
  assert.ok(fam.yearsToFire !== null && fam.yearsToFire < 20);
  assert.equal(fam.fastestAlone, 20);
  assert.equal(fam.fireYear, 2026 + Math.ceil(fam.yearsToFire));
});

test("uses the most careful assumptions among members", () => {
  const fam = familyPlan([member("Asha", share({ withdrawalRate: 4 })), member("Ravi", share({ withdrawalRate: 3 }))], "family", NOW);
  assert.equal(fam.fireTarget, (80000 * 12) / 0.03);
});

test("progress-only members or members who never opened the app block the family year", () => {
  const hidden = privateShare(share({ amounts: false }));
  assert.equal(hidden.portfolio, undefined);
  assert.equal(hidden.netWorth, undefined);
  assert.equal(hidden.xp, 1200);
  const fam = familyPlan([member("Asha", share()), member("Ravi", hidden)], "family", NOW);
  assert.equal(fam.ready, false);
  assert.deepEqual(fam.missing, ["Ravi"]);
  assert.equal(familyPlan([member("Asha", share()), member("Ravi", null)], "family", NOW).ready, false);
  assert.equal(familyPlan([member("Asha", share())], "family", NOW).ready, false); // alone
});

test("family streak counts months where everyone logged; this month may still be open", () => {
  const a = member("Asha", share({ loggedMonths: ["2026-12-01", "2026-11-01", "2026-10-01", "2026-09-01"] }));
  const b = member("Ravi", share({ loggedMonths: ["2026-11-01", "2026-10-01", "2026-08-01"] }));
  assert.equal(familyStreak([a, b], NOW), 2); // Dec open for Ravi → counts Nov, Oct
  assert.equal(familyMonths([a, b], NOW), 2);
  assert.equal(familyStreak([a], NOW), 0); // a family needs 2+
  const c = member("Asha", share({ loggedMonths: ["2026-12-01", "2026-11-01"] })), d = member("Ravi", share({ loggedMonths: ["2026-12-01", "2026-11-01"] }));
  assert.equal(familyStreak([c, d], NOW), 2);
  assert.equal(familyStreak([c, member("Ravi", null)], NOW), 0);
});

test("family months add XP, capped at 12 a year", () => {
  const base = { levelsCleared: 0, badgesEarned: 0, checkins: 0, investmentStreak: 0, lessonsCompleted: 0, lessonsCorrect: 0, goalsCreated: 0, goalsCompleted: 0, goalProgressPercent: 0 };
  assert.equal(getXp({ ...base, familyMonths: 3 }).total, 150);
  assert.equal(getXp({ ...base, familyMonths: 20 }).total, 600);
  assert.equal(getXp(base).total, 0);
});
