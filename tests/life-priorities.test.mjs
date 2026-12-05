import assert from "node:assert/strict";
import test from "node:test";
import { LIFE_PRIORITIES, suggestedGoals, wishMonthly, isWish } from "../lib/lifePriorities.ts";

test("each priority has a label and tip", () => {
  assert.ok(LIFE_PRIORITIES.length >= 8);
  LIFE_PRIORITIES.forEach(p => { assert.ok(p.label && p.tip && p.emoji); });
});

test("suggested goals follow the chosen priorities and skip goals already there", () => {
  const s = suggestedGoals(["travel", "giving", "business"], "INR");
  assert.deepEqual(s.map(g => g.priority), ["travel", "travel", "giving", "business"]);
  assert.ok(s.every(g => g.target > 0 && g.years > 0));
  const without = suggestedGoals(["travel"], "INR", ["yearly travel fund"]);
  assert.deepEqual(without.map(g => g.key), ["travel-big"]);
  assert.equal(suggestedGoals(["wishes"], "INR").length, 0); // wishes go to the Wish list, not a big goal
  assert.ok(suggestedGoals(["giving"], "AED")[0].target < 10000); // AED amounts
});

test("wish list: monthly set-aside to buy in cash", () => {
  assert.equal(wishMonthly(60000, 6), 10000);
  assert.equal(wishMonthly(25000, 4), 6300); // rounded up to 100
  assert.equal(wishMonthly(60000, 6, 60000), 0);
  assert.equal(wishMonthly(0, 6), 0);
  assert.ok(isWish("gadget") && !isWish("travel"));
});
