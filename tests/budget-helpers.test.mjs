import assert from "node:assert/strict";
import test from "node:test";
import { needsWantsSavings, safeToSpend, smartLimits } from "../lib/budgetHelpers.ts";

test("safe to spend: left in limited categories, per day incl. today", () => {
  const s = safeToSpend({ groceries: 10000, dining: 4000, housing: 0 }, { groceries: 6000, dining: 1000, housing: 25000, personal: 9000 }, new Date(2026, 11, 22));
  assert.equal(s.limitTotal, 14000);
  assert.equal(s.spentInLimits, 7000); // housing has no limit, personal has none either
  assert.equal(s.left, 7000);
  assert.equal(s.daysLeft, 10); // 22..31 Dec
  assert.equal(s.perDay, 700);
  assert.equal(s.over, false);
  assert.equal(safeToSpend({}, { groceries: 100 }), null);
  const over = safeToSpend({ dining: 2000 }, { dining: 3500 }, new Date(2026, 11, 31));
  assert.equal(over.over, true); assert.equal(over.perDay, 0); assert.equal(over.daysLeft, 1);
});

test("smart limits: 3-month average, wants trimmed 10% unless valued, needs kept", () => {
  const prev = [{ groceries: 9000, dining: 5000, personal: 3000 }, { groceries: 11000, dining: 3000, personal: 3000 }, {}];
  const l = smartLimits(prev, ["personal"], ["groceries", "dining", "personal", "health"]);
  assert.equal(l.groceries, 10000);
  assert.equal(l.dining, 3600);
  assert.equal(l.personal, 3000);
  assert.equal(l.health, 0);
  assert.deepEqual(smartLimits([], [], ["groceries"]), {});
});

test("needs / wants / savings split with EMIs as needs", () => {
  const s = needsWantsSavings({ housing: 25000, groceries: 10000, dining: 8000, personal: 7000 }, 15000, 30000, 100000);
  assert.equal(s.needs, 50000); assert.equal(s.wants, 15000); assert.equal(s.savings, 30000);
  assert.equal(Math.round(s.savingsPct), 30);
  assert.match(s.verdict, /FIRE pace/);
  assert.equal(needsWantsSavings({}, 0, 0, 0), null);
  assert.match(needsWantsSavings({ dining: 40000 }, 0, 5000, 100000).verdict, /Wants/);
});

test("limits to review: 3-month average clearly above the limit suggests a new limit", async () => {
  const { limitSuggestions } = await import("../lib/budgetHelpers.ts");
  const prev = [{ groceries: 11200, dining: 4100, fuel: 3000 }, { groceries: 10800, dining: 3900 }, { groceries: 11000, dining: 4000, fuel: 3000 }];
  const s = limitSuggestions({ groceries: 10000, dining: 4000, fuel: 0 }, prev);
  assert.equal(s.length, 1); // dining is on its limit; fuel has no limit
  assert.equal(s[0].category, "groceries");
  assert.equal(s[0].average, 11000);
  assert.equal(s[0].suggested, 11000);
  assert.equal(s[0].months, 3);
  // Small gaps are ignored (under 5% or under 500).
  assert.equal(limitSuggestions({ groceries: 10700 }, prev).length, 0);
  // One month isn't a trend.
  assert.equal(limitSuggestions({ groceries: 10000 }, [prev[0]]).length, 0);
  // Empty months don't count; rounds up to the next 100.
  const r = limitSuggestions({ dining: 2000 }, [{ dining: 2650 }, {}, { dining: 2700 }]);
  assert.equal(r[0].months, 2); assert.equal(r[0].suggested, 2700);
});
