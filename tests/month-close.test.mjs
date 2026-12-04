import assert from "node:assert/strict";
import test from "node:test";
import { applyClose, buildClosePlan, needsClose, readApplied, splitByValue } from "../lib/monthClose.ts";

const acc = (id, investment_type, current_value, extra = {}) => ({ id, name: id.toUpperCase(), kind: "asset", investment_type, current_value, fire_treatment: ["provident_fund", "nps_tier_1", "ppf"].includes(investment_type) ? "later" : "available", ...extra });
const month = (salary_pf, salary_pension, invested, extra_invested = 0) => ({ salary_pf, salary_pension, invested, extra_invested });

test("EPF and NPS from salary go to the EPF and NPS items", () => {
  const plan = buildClosePlan(month(7200, 5000, 0), [acc("epf", "provident_fund", 400000), acc("nps", "nps_tier_1", 150000)]);
  assert.deepEqual(plan.rows.map(r => [r.source, r.accountId, r.add, r.countsForFire]), [["epf", "epf", 7200, false], ["nps", "nps", 5000, false]]);
  assert.equal(plan.total, 12200);
  assert.deepEqual(plan.missing, []);
});

test("SIPs are split across mutual funds by size, whole rupees, adding up exactly", () => {
  const plan = buildClosePlan(month(0, 0, 20000, 1001), [acc("big", "mutual_fund", 300000), acc("small", "mutual_fund", 100000), acc("goal", "mutual_fund", 0, { goal_id: "g1" })]);
  assert.deepEqual(plan.rows.map(r => [r.accountId, r.add]), [["big", 15751], ["small", 5250]]);
  assert.equal(plan.total, 21001);
  assert.equal(splitByValue(100, [{ current_value: 0 }, { current_value: 0 }, { current_value: 0 }]).reduce((a, b) => a + b, 0), 100);
});

test("no matching item: nothing is invented, the person is pointed to Portfolio", () => {
  const plan = buildClosePlan(month(7200, 0, 15000), [acc("cash", null, 50000)]);
  assert.deepEqual(plan.rows, []);
  assert.deepEqual(plan.missing.map(m => [m.source, m.amount]), [["epf", 7200], ["invested", 15000]]);
});

test("investing falls back to stocks when there are no mutual funds", () => {
  const plan = buildClosePlan(month(0, 0, 10000), [acc("demat", "stocks", 200000)]);
  assert.deepEqual(plan.rows.map(r => [r.accountId, r.add]), [["demat", 10000]]);
});

test("applying chosen lines gives new balances and the change in net worth and FIRE portfolio", () => {
  const plan = buildClosePlan(month(7200, 0, 20000), [acc("epf", "provident_fund", 400000), acc("mf", "mutual_fund", 500000)]);
  const chosen = Object.fromEntries(plan.rows.map(r => [r.key, r.add]));
  const out = applyClose(plan.rows, chosen);
  assert.deepEqual(out.updates, [{ id: "epf", value: 407200 }, { id: "mf", value: 520000 }]);
  assert.equal(out.netWorth, 27200);
  assert.equal(out.firePortfolio, 20000); // EPF counts later, not toward FIRE now
  const edited = applyClose(plan.rows, { ...chosen, [plan.rows[0].key]: 0 });
  assert.deepEqual(edited.updates, [{ id: "mf", value: 520000 }]);
});

test("a month needs closing only once, and never for auto-filled guesses", () => {
  assert.equal(needsClose({ ...month(7200, 0, 0) }), true);
  assert.equal(needsClose({ ...month(7200, 0, 0), portfolio_applied: { at: "2026-12-04T10:00:00Z" } }), false);
  assert.equal(needsClose({ ...month(7200, 0, 0), auto_filled: true }), false);
  assert.equal(needsClose({ ...month(0, 0, 0) }), false);
  assert.deepEqual(readApplied({ at: "x", skipped: true }), { at: "x", skipped: true, epf: 0, nps: 0, invested: 0 });
  assert.equal(readApplied(null), null);
});
