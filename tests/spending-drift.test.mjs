import assert from "node:assert/strict";
import test from "node:test";
import { isDriftDismissed, spendingDrift } from "../lib/spendingDrift.ts";

const m = (month_start, expenses, debt_paid = 0, auto_filled = false) => ({ month_start, expenses, debt_paid, auto_filled });

test("suggests the 3-month average (spending + EMIs) when it moved up", () => {
  const d = spendingDrift({ usual: 50000, withdrawalRate: 4, checkins: [m("2026-11-01", 50000, 10000), m("2026-10-01", 48000, 10000), m("2026-09-01", 52000, 10000), m("2026-08-01", 1000)] });
  assert.equal(d.average, 60000);
  assert.equal(d.direction, "up");
  assert.equal(d.emis, 10000);
  assert.deepEqual(d.months, ["2026-11-01", "2026-10-01", "2026-09-01"]);
  assert.equal(d.currentFire, 15000000);
  assert.equal(d.newFire, 18000000);
});

test("rounds to the nearest 100 and handles spending going down", () => {
  const d = spendingDrift({ usual: 80000, withdrawalRate: 3.5, checkins: [m("2026-11-01", 60120), m("2026-10-01", 61010)] });
  assert.equal(d.average, 60600);
  assert.equal(d.direction, "down");
});

test("ignores auto-filled months and needs at least 2 real ones", () => {
  assert.equal(spendingDrift({ usual: 50000, withdrawalRate: 4, checkins: [m("2026-11-01", 50000, 0, true), m("2026-10-01", 90000)] }), null);
  const d = spendingDrift({ usual: 50000, withdrawalRate: 4, checkins: [m("2026-11-01", 50000, 0, true), m("2026-10-01", 70000), m("2026-09-01", 70000)] });
  assert.equal(d.average, 70000);
  assert.deepEqual(d.months, ["2026-10-01", "2026-09-01"]);
});

test("stays quiet for small changes", () => {
  assert.equal(spendingDrift({ usual: 50000, withdrawalRate: 4, checkins: [m("2026-11-01", 54000), m("2026-10-01", 54000)] }), null); // 8%
  assert.equal(spendingDrift({ usual: 5000, withdrawalRate: 4, checkins: [m("2026-11-01", 5800), m("2026-10-01", 5800)] }), null); // 16% but only ₹800
});

test("skips when a planned retirement spending sets the FIRE number, or no usual spending", () => {
  const checkins = [m("2026-11-01", 90000), m("2026-10-01", 90000)];
  assert.equal(spendingDrift({ usual: 50000, withdrawalRate: 4, retirementExpenses: 70000, checkins }), null);
  assert.equal(spendingDrift({ usual: 0, withdrawalRate: 4, checkins }), null);
});

test("Keep is remembered until a newer month is logged", () => {
  const d = spendingDrift({ usual: 50000, withdrawalRate: 4, checkins: [m("2026-11-01", 70000), m("2026-10-01", 70000)] });
  assert.equal(isDriftDismissed("2026-11-01", d), true);
  assert.equal(isDriftDismissed("2026-10-01", d), false);
  assert.equal(isDriftDismissed(null, d), false);
});
