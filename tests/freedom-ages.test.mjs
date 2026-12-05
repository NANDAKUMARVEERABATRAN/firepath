import assert from "node:assert/strict";
import test from "node:test";
import { freedomAges, realRate, stageOf } from "../lib/freedomAges.ts";

const base = { age: 32, monthlySpending: 55000, withdrawalRate: 3.5, returnPercent: 11, inflationPercent: 6, accessible: 1050000, monthlyInvesting: 30000,
  locked: [{ value: 450000, monthly: 7200, availableFromAge: 58 }, { value: 180000, monthly: 5000, availableFromAge: 60 }] };

test("stages: 30s/40s early freedom, 50s early retirement, 60 regular retirement", () => {
  assert.equal(stageOf(40), "early"); assert.equal(stageOf(55), "early-retirement"); assert.equal(stageOf(60), "retirement");
});

test("FIRE number is the same at every age; money needed in hand is bigger the earlier you stop", () => {
  const rows = freedomAges(base);
  assert.deepEqual(rows.map(r => r.age), [35, 40, 45, 50, 55, 60]);
  const fire = 55000 * 12 / 0.035;
  rows.forEach(r => assert.ok(Math.abs(r.fireNumber - fire) < 1));
  // Earlier stop = longer bridge before EPF/NPS open = more of your own money needed.
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i].needAccessible <= rows[i - 1].needAccessible, `need at ${rows[i].age} <= need at ${rows[i - 1].age}`);
  const at40 = rows.find(r => r.age === 40), at60 = rows.find(r => r.age === 60);
  assert.equal(at40.bridgeYears, 20); // until NPS opens at 60
  assert.equal(at60.bridgeYears, 0);
  // At 60 EPF/NPS count straight away, so you need less than the full FIRE number.
  assert.ok(at60.needAccessible < fire && at60.needAccessible > 0);
  assert.ok(at60.lockedThen > 0);
});

test("on track vs extra monthly investing needed", () => {
  const rows = freedomAges(base);
  const at60 = rows.find(r => r.age === 60), at40 = rows.find(r => r.age === 40);
  assert.equal(at40.onTrack, false);
  assert.ok(at40.extraMonthly > 0);
  // With the extra amount you do get there (within rounding).
  const fixed = freedomAges({ ...base, monthlyInvesting: base.monthlyInvesting + at40.extraMonthly, ages: [40] })[0];
  assert.equal(fixed.onTrack, true);
  if (at60.onTrack) assert.equal(at60.extraMonthly, 0);
});

test("no locked funds: need equals the FIRE number at every age", () => {
  const rows = freedomAges({ ...base, locked: [], ages: [45, 60] });
  rows.forEach(r => { assert.equal(r.bridgeYears, 0); assert.ok(Math.abs(r.needAccessible - r.fireNumber) <= 10000); });
});

test("real rate", () => { assert.ok(Math.abs(realRate(11, 6) - 0.04717) < 0.0001); });

test("missing numbers never produce NaN (profile without EPF/NPS or with blanks)", () => {
  const rows = freedomAges({ ...base, accessible: NaN, monthlyInvesting: undefined,
    locked: [{ value: NaN, monthly: NaN, availableFromAge: 58 }, { value: 0, monthly: undefined, availableFromAge: NaN }, { value: 200000, monthly: 0, availableFromAge: NaN }] });
  rows.forEach(r => { for (const k of ["needAccessible", "projected", "lockedThen", "extraMonthly", "fireNumber"]) assert.ok(Number.isFinite(r[k]), `${k} at ${r.age}`); });
  // The fund with an unknown access age is assumed to open at 60.
  assert.equal(rows.find(r => r.age === 40).bridgeYears, 20);
});
