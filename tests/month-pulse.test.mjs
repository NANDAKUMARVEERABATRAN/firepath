import assert from "node:assert/strict";
import test from "node:test";
import { monthPulse } from "../lib/monthPulse.ts";

test("budget order: money in → EMIs → invest first → spend what's left", () => {
  const p = monthPulse({ income: 140000, debt_paid: 36000, invested: 30000, extra_invested: 0, salary_savings: 12200, expenses: 55000 });
  assert.equal(p.toSpend, 74000);
  assert.equal(p.left, 19000);
  assert.ok(Math.abs(p.investedPct - (42200 / 152200) * 100) < 1e-9);
  assert.equal(p.verdict, "good"); // 27.7%
  assert.equal(p.paidFirst, true);
});

test("over the spending money, and nothing invested", () => {
  const p = monthPulse({ income: 50000, debt_paid: 10000, invested: 0, expenses: 45000 });
  assert.equal(p.left, -5000);
  assert.equal(p.verdict, "over");
  assert.equal(p.paidFirst, false);
  assert.equal(monthPulse({ income: 100000, debt_paid: 0, invested: 35000, expenses: 40000 }).verdict, "great");
  assert.equal(monthPulse({ income: 0, debt_paid: 0, invested: 0, expenses: 0 }).investedPct, 0);
});
