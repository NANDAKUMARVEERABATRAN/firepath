import assert from "node:assert/strict";
import test from "node:test";
import { buildDebtPlan, durationLabel, emiFor, loansClosedXp, normalizeLoans, prepayOrder, simulate } from "../lib/debtPlan.ts";

const wealth = { portfolio: 500000, investing: 20000, fireTarget: 30000000, returnPercent: 11, inflationPercent: 6 };
const loans = [
  { id: "home", name: "Home loan", category: "home_loan", balance: 3000000, rate: 8.5, emi: 30000 },
  { id: "card", name: "HDFC card", category: "credit_card", balance: 80000, rate: 40, emi: 5000 },
  { id: "pl", name: "Personal loan", category: "personal_loan", balance: 300000, rate: 14, emi: 10000 },
];

test("EMI formula matches a standard loan (₹10L, 10%, 10 years ≈ ₹13,215)", () => {
  assert.equal(Math.round(emiFor(1000000, 10, 120)), 13215);
});

test("missing rate and EMI are estimated and flagged", () => {
  const [card, pl] = normalizeLoans([{ id: "a", name: "", category: "credit_card", balance: 50000, rate: null, emi: null }, { id: "b", name: "PL", category: "personal_loan", balance: 100000, rate: 0, emi: null }]);
  assert.equal(card.rate, 42); assert.ok(card.rateEstimated); assert.equal(card.emi, 2500); assert.ok(card.emiEstimated);
  assert.equal(pl.rate, 14); assert.ok(pl.emi > 1000);
  assert.equal(normalizeLoans([{ id: "z", name: "Closed", category: "other", balance: 0, rate: 10, emi: 0 }]).length, 0);
});

test("avalanche targets the costliest loan; snowball the smallest; cheap loans skipped by default", () => {
  const n = normalizeLoans(loans);
  assert.deepEqual(prepayOrder(n, "avalanche", "costly", 11).map(l => l.id), ["card", "pl"]);
  assert.deepEqual(prepayOrder(n, "avalanche", "all", 11).map(l => l.id), ["card", "pl", "home"]);
  assert.deepEqual(prepayOrder(n, "snowball", "all", 11).map(l => l.id), ["card", "pl", "home"].sort((a, b) => n.find(l => l.id === a).balance - n.find(l => l.id === b).balance));
});

test("the plan closes costly loans sooner and saves interest; same money goes out", () => {
  const p = buildDebtPlan(loans, wealth, { extra: 10000, strategy: "avalanche", scope: "costly" });
  const card = id => p.plan.payoffs.find(x => x.id === id).month;
  const base = id => p.baseline.payoffs.find(x => x.id === id).month;
  assert.ok(card("card") < base("card"));
  assert.ok(card("pl") < base("pl"));
  assert.equal(card("home"), base("home")); // not prepaid by default
  assert.ok(p.interestSaved > 0);
  assert.ok(p.fireMonthsSooner >= 0, "clearing 14–40% loans before investing never delays FIRE");
});

test("prepaying everything gets debt-free sooner than the costly-only plan", () => {
  const costly = buildDebtPlan(loans, wealth, { extra: 10000, strategy: "avalanche", scope: "costly" });
  const all = buildDebtPlan(loans, wealth, { extra: 10000, strategy: "avalanche", scope: "all" });
  assert.ok(all.plan.debtFreeMonth < costly.plan.debtFreeMonth);
  assert.ok(all.monthsSooner > 0);
});

test("an EMI below the monthly interest is flagged and never closes without extra", () => {
  const p = buildDebtPlan([{ id: "x", name: "Card", category: "credit_card", balance: 100000, rate: 42, emi: 3000 }], wealth, { extra: 0, strategy: "avalanche", scope: "costly" });
  assert.equal(p.growing.length, 1);
  assert.equal(p.baseline.debtFreeMonth, null);
  const fixed = buildDebtPlan([{ id: "x", name: "Card", category: "credit_card", balance: 100000, rate: 42, emi: 3000 }], wealth, { extra: 5000, strategy: "avalanche", scope: "costly" });
  assert.ok(fixed.plan.debtFreeMonth !== null && fixed.plan.debtFreeMonth < 24);
});

test("no loans: nothing to plan, FIRE month still computed", () => {
  const run = simulate([], wealth, { extra: 0, strategy: "avalanche", scope: "costly" }, true);
  assert.equal(run.debtFreeMonth, 0);
  assert.ok(run.fireMonth > 0);
});

test("labels and XP", () => {
  assert.equal(durationLabel(8), "8 months");
  assert.equal(durationLabel(40), "3 yrs 4 mo");
  assert.equal(durationLabel(24), "2 years");
  assert.equal(loansClosedXp(2), 300);
  assert.equal(loansClosedXp(50), 1500);
});
