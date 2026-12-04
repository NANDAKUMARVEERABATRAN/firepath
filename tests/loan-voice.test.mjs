import assert from "node:assert/strict";
import test from "node:test";
import { parseSpokenLoans } from "../lib/loanVoice.ts";

test("one loan with amount, rate and EMI", () => {
  assert.deepEqual(parseSpokenLoans("personal loan 3 lakh at 14 percent EMI 10k"), [{ category: "personal_loan", name: "Personal loan", balance: 300000, rate: 14, emi: 10000 }]);
});

test("several loans in one sentence, with % and commas in numbers", () => {
  const loans = parseSpokenLoans("home loan outstanding 24 lakh 8.5% EMI 32,000, credit card 80 thousand, car loan 4.5 lakh emi 12000");
  assert.equal(loans.length, 3);
  assert.deepEqual(loans[0], { category: "home_loan", name: "Home loan", balance: 2400000, rate: 8.5, emi: 32000 });
  assert.deepEqual(loans[1], { category: "credit_card", name: "Credit card", balance: 80000, rate: null, emi: null });
  assert.deepEqual(loans[2], { category: "vehicle_loan", name: "Vehicle loan", balance: 450000, rate: null, emi: 12000 });
});

test("spoken rate words and Hinglish", () => {
  const [l] = parseSpokenLoans("gold loan do lakh nine percent kist 5000");
  assert.equal(l.category, "gold_loan"); assert.equal(l.balance, 200000); assert.equal(l.rate, 9); assert.equal(l.emi, 5000);
});

test("Hindi loan names", () => {
  const [l] = parseSpokenLoans("होम लोन 20 लाख 9 प्रतिशत");
  assert.equal(l.category, "home_loan"); assert.equal(l.balance, 2000000); assert.equal(l.rate, 9);
});

test("generic loan and nothing to read", () => {
  assert.equal(parseSpokenLoans("loan from friend 50000")[0].category, "other");
  assert.deepEqual(parseSpokenLoans("I have some loans"), []);
});
