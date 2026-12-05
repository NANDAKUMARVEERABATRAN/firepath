import assert from "node:assert/strict";
import test from "node:test";
import { fireChecklist } from "../lib/fireChecklist.ts";

const money = v => `₹${Math.round(v).toLocaleString("en-IN")}`;
const base = { monthName: "December", lastMonthName: "November", checkin: null, loanEmis: 36000, plannedInvesting: 42200, goalsMonthly: 23000,
  emergencyMonths: 5.5, monthlySpending: 55000, lastMonthClosed: false, lessonThisWeek: false, dayOfMonth: 5 };

test("start of the month: steps in money order, nothing ticked", () => {
  const l = fireChecklist(base, money);
  assert.deepEqual(l.map(i => i.id), ["emis", "invest", "spend", "log", "close", "buffer", "lesson"]);
  assert.ok(l.every(i => !i.done));
  assert.match(l[1].label, /₹42,200/);
  assert.match(l[1].detail, /₹23,000 for your goals/);
  assert.match(l[5].detail, /₹27,500 to go/);
});

test("ticked from real numbers", () => {
  const checkin = { income: 140000, debt_paid: 36000, invested: 30000, extra_invested: 0, salary_savings: 12200, expenses: 64000 };
  const l = fireChecklist({ ...base, checkin, lastMonthClosed: true, lessonThisWeek: true, emergencyMonths: 7, dayOfMonth: 28 }, money);
  const by = Object.fromEntries(l.map(i => [i.id, i]));
  assert.equal(by.emis.done, true); assert.equal(by.invest.done, true); assert.equal(by.spend.done, true);
  assert.equal(by.log.done, true); assert.equal(by.close.done, true); assert.equal(by.lesson.done, true);
  assert.equal(by.buffer, undefined); // 6+ months: not shown
  // Mid-month the spending step waits for month end; overspending is called out.
  assert.equal(fireChecklist({ ...base, checkin, dayOfMonth: 10 }, money).find(i => i.id === "spend").done, false);
  const over = fireChecklist({ ...base, checkin: { ...checkin, expenses: 80000 }, dayOfMonth: 28 }, money).find(i => i.id === "spend");
  assert.equal(over.done, false); assert.match(over.detail, /₹6,000 over/);
});

test("no loans: no EMI step; no plan amount: any investing counts", () => {
  const l = fireChecklist({ ...base, loanEmis: 0, plannedInvesting: 0, lastMonthName: null, checkin: { income: 50000, debt_paid: 0, invested: 5000, expenses: 20000 } }, money);
  assert.deepEqual(l.map(i => i.id), ["invest", "spend", "log", "buffer", "lesson"]);
  assert.equal(l[0].done, true);
});
