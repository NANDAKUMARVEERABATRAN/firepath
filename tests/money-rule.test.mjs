import assert from "node:assert/strict";
import test from "node:test";
import { checkMonth, MONEY_RULES, ruleById, ruleProgress, ruleXp, suggestRule } from "../lib/moneyRule.ts";

const m = (month, income, expenses, invested, extra = {}) => ({ month_start: `2026-${String(month).padStart(2, "0")}-01`, income, expenses, invested, ...extra });

test("pay yourself first: 10% of take-home invested", () => {
  const r = ruleById("pay-first");
  assert.equal(checkMonth(r, m(5, 100000, 60000, 10000), []).kept, true);
  assert.equal(checkMonth(r, m(5, 100000, 60000, 8000), []).kept, false);
  assert.equal(checkMonth(r, m(5, 100000, 60000, 5000, { extra_invested: 6000 }), []).kept, true); // bonus counts
});

test("savings-rate rules use EPF/NPS in earnings", () => {
  const tenth = ruleById("tenth"), half = ruleById("need-less");
  assert.equal(checkMonth(tenth, m(5, 100000, 95000, 0), []).kept, false);
  assert.equal(checkMonth(tenth, m(5, 100000, 95000, 0, { salary_savings: 10000 }), []).kept, true); // 15k of 110k
  assert.equal(checkMonth(half, m(5, 100000, 49000, 30000), []).kept, true);
});

test("know what's enough compares with the usual month", () => {
  const r = ruleById("enough");
  const history = [m(2, 100000, 50000, 0), m(3, 100000, 52000, 0), m(4, 100000, 48000, 0)];
  assert.equal(checkMonth(r, m(5, 120000, 52000, 0), history).kept, true); // ≤ 50k × 1.05
  assert.equal(checkMonth(r, m(5, 120000, 60000, 0), history).kept, false);
  assert.match(checkMonth(r, m(5, 100000, 60000, 0), []).detail, /First month/);
});

test("grow it: never less than last month (2% wiggle room)", () => {
  const r = ruleById("grow-sip");
  const prev = [m(4, 100000, 50000, 20000)];
  assert.equal(checkMonth(r, m(5, 100000, 50000, 19800), prev).kept, true);
  assert.equal(checkMonth(r, m(5, 100000, 50000, 15000), prev).kept, false);
  assert.equal(checkMonth(r, m(5, 100000, 50000, 0), prev).kept, false);
  assert.equal(checkMonth(r, m(6, 100000, 50000, 5000), prev).kept, true); // gap month: no "previous" to beat
});

test("progress: streak needs consecutive kept months; levels from kept months; auto-filled ignored", () => {
  const r = ruleById("tenth");
  const rows = [m(1, 100, 80, 0), m(2, 100, 95, 0), m(3, 100, 80, 0), m(4, 100, 80, 0), m(5, 100, 80, 0, { auto_filled: true }), m(6, 100, 80, 0)];
  const p = ruleProgress(r, rows);
  assert.equal(p.months.length, 5);
  assert.equal(p.kept, 4);
  assert.equal(p.streak, 1); // May was auto-filled → gap before June
  assert.equal(p.best, 2);
  assert.equal(p.level.name, "Bronze");
  assert.equal(p.next.name, "Silver");
  assert.equal(p.toNext, 2);
  assert.equal(ruleProgress(r, rows, "2026-04-01").kept, 2); // counted from when the rule was chosen
});

test("XP, suggestions and catalogue", () => {
  assert.equal(ruleXp(5), 150);
  assert.equal(ruleXp(100), 1080);
  assert.equal(suggestRule(20, false).id, "pay-first");
  assert.equal(suggestRule(5, true).id, "tenth");
  assert.equal(suggestRule(20, true).id, "grow-sip");
  assert.equal(suggestRule(60, true).id, "need-less");
  assert.equal(new Set(MONEY_RULES.map(r => r.id)).size, MONEY_RULES.length);
});
