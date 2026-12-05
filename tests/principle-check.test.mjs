import assert from "node:assert/strict";
import test from "node:test";
import { principleCheck } from "../lib/principleCheck.ts";

const money = v => `₹${Math.round(v).toLocaleString("en-IN")}`;

test("a healthy month follows all counted principles", () => {
  const r = principleCheck({ moneyIn: 140000, fromSalary: 12200, emis: 36000, invested: 30000, spent: 64000,
    limits: { groceries: 12000, dining: 5000 }, spentBy: { groceries: 11000, dining: 4000 } }, money);
  assert.deepEqual(r.checks.map(c => c.status), ["pass", "pass", "pass", "pass"]);
  assert.equal(r.followed, 4); assert.equal(r.counted, 4);
  assert.match(r.checks[0].detail, /28% invested/);
  assert.match(r.checks[1].detail, /₹10,000 to spare/);
});

test("overspending, heavy EMIs, nothing invested, limits broken", () => {
  const r = principleCheck({ moneyIn: 60000, fromSalary: 0, emis: 35000, invested: 0, spent: 30000,
    limits: { groceries: 8000, dining: 3000 }, spentBy: { groceries: 9000, dining: 2000 }, labels: { groceries: "Groceries" } }, money);
  assert.deepEqual(r.checks.map(c => c.status), ["miss", "miss", "miss", "partial"]);
  assert.match(r.checks[1].detail, /₹5,000 more/);
  assert.match(r.checks[2].detail, /58%/);
  assert.match(r.checks[3].detail, /Groceries/);
  assert.equal(r.followed, 0);
});

test("no limits set: that check isn't counted; small investing is partial; mid EMIs partial", () => {
  const r = principleCheck({ moneyIn: 100000, fromSalary: 0, emis: 40000, invested: 5000, spent: 50000 }, money);
  assert.deepEqual(r.checks.map(c => c.status), ["partial", "pass", "partial", "na"]);
  assert.equal(r.counted, 3);
  assert.equal(principleCheck({ moneyIn: 50000, fromSalary: 0, emis: 0, invested: 10000, spent: 20000 }, money).checks[2].status, "pass");
});
