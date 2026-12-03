import assert from "node:assert/strict";
import test from "node:test";
import { coverEstimate, futureCost, milestoneGoalName, milestonesFor } from "../lib/dependents.ts";

const NOW = new Date(2026, 11, 3);

test("a young child gets college at 18 and a wedding at 27, grown with their own inflation", () => {
  const ms = milestonesFor({ id: "c1", name: "Aarav", relation: "child", birth_year: 2020 }, "IN", NOW);
  assert.deepEqual(ms.map(m => [m.key, m.year, m.years]), [["college", 2038, 12], ["wedding", 2047, 21]]);
  const college = ms[0];
  assert.equal(college.category, "education");
  assert.equal(college.futureCost, futureCost(2000000, 10, 12)); // education inflation 10%
  assert.ok(college.futureCost > 6000000 && college.futureCost < 6400000);
  assert.equal(college.date, "2038-06-01");
  assert.equal(milestoneGoalName(college), "Aarav’s college / higher studies");
});

test("milestones already passed, or needing an unknown age, are skipped", () => {
  assert.deepEqual(milestonesFor({ id: "c", name: "Big", relation: "child", birth_year: 2005 }, "IN", NOW).map(m => m.key), ["wedding"]); // 21 now
  assert.equal(milestonesFor({ id: "c", name: "Older", relation: "child", birth_year: 1995 }, "IN", NOW).length, 0);
  assert.equal(milestonesFor({ id: "c", name: "NoYear", relation: "child", birth_year: null }, "IN", NOW).length, 0);
  assert.equal(milestonesFor({ id: "o", name: "Aunt", relation: "other", birth_year: 1970 }, "IN", NOW).length, 0);
});

test("parents get a health fund in 3 years at medical inflation; edited costs are used", () => {
  const [health] = milestonesFor({ id: "p", name: "Amma", relation: "parent", birth_year: null }, "IN", NOW, { parent_health: 800000 });
  assert.equal(health.key, "parent_health");
  assert.equal(health.category, "parents");
  assert.equal(health.year, 2029);
  assert.equal(health.futureCost, futureCost(800000, 12, 3));
  assert.equal(milestonesFor({ id: "p", name: "Amma", relation: "parent", birth_year: null }, "IN", NOW, { parent_health: 0 })[0].futureCost, 0);
});

test("UAE uses AED amounts", () => {
  const [college] = milestonesFor({ id: "c", name: "Sara", relation: "child", birth_year: 2016 }, "AE", NOW);
  assert.equal(college.todayCost, 300000);
});

test("cover guide: 10 years of spending + loans + children's goal gaps; FIRE savings are not subtracted", () => {
  const c = coverEstimate({ monthlyExpenses: 80000, loans: 3000000, goalGaps: 6000000, existingCover: 10000000 });
  assert.equal(c.needed, 80000 * 120 + 3000000 + 6000000);
  assert.equal(c.gap, c.needed - 10000000);
  assert.equal(coverEstimate({ monthlyExpenses: 10000, loans: 0, goalGaps: 0, existingCover: 50000000 }).gap, 0);
});
