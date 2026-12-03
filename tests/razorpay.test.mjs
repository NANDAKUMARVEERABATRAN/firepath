import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { choosePlan, GRACE_DAYS, planKeyFor, razorpayConfig, startAtFor, syncSubscription, verifyCheckoutSignature, verifyWebhookSignature } from "../lib/razorpay.ts";

const NOW = Date.UTC(2026, 11, 20, 6, 0, 0);
const DAY = 86400;
const nowSec = Math.floor(NOW / 1000);
const U = "user-1";
const trial = (daysLeft) => ({
  user_id: U, plan: "trial", status: "active", current_period_end: new Date(NOW + daysLeft * DAY * 1000).toISOString(),
  trial_started_at: new Date(NOW - 5 * DAY * 1000).toISOString(), provider: null, provider_ref: null, provider_plan: null, provider_status: null,
});
const sub = (over) => ({ id: "sub_A", plan_id: "plan_m", status: "active", current_end: nowSec + 30 * DAY, paid_count: 1, ...over });

test("signatures: checkout and webhook HMACs are checked exactly", () => {
  const secret = "s3cret";
  const good = createHmac("sha256", secret).update("pay_1|sub_A").digest("hex");
  assert.equal(verifyCheckoutSignature("pay_1", "sub_A", good, secret), true);
  assert.equal(verifyCheckoutSignature("pay_1", "sub_B", good, secret), false);
  assert.equal(verifyCheckoutSignature("", "sub_A", good, secret), false);
  const body = '{"event":"subscription.charged"}';
  const sig = createHmac("sha256", "wh").update(body).digest("hex");
  assert.equal(verifyWebhookSignature(body, sig, "wh"), true);
  assert.equal(verifyWebhookSignature(body + " ", sig, "wh"), false);
  assert.equal(verifyWebhookSignature(body, null, "wh"), false);
});

test("config and plans: off without keys; founding members get the founding yearly plan", () => {
  assert.equal(razorpayConfig({}), null);
  const cfg = razorpayConfig({ RAZORPAY_KEY_ID: "k", RAZORPAY_KEY_SECRET: "s", RAZORPAY_PLAN_MONTHLY: "plan_m", RAZORPAY_PLAN_YEARLY: "plan_y", RAZORPAY_PLAN_FOUNDING: "plan_f" });
  assert.equal(planKeyFor("plan_f", cfg.plans), "founding");
  assert.equal(planKeyFor("plan_x", cfg.plans), null);
  assert.equal(choosePlan("yearly", true, cfg.plans), "founding");
  assert.equal(choosePlan("monthly", true, cfg.plans), "monthly");
  assert.equal(choosePlan("yearly", false, cfg.plans), "yearly");
  assert.equal(choosePlan("yearly", true, { yearly: "plan_y" }), "yearly");
  assert.equal(choosePlan("monthly", false, { yearly: "plan_y" }), null);
});

test("billing waits until trial or paid days run out", () => {
  assert.equal(startAtFor(trial(9), NOW), nowSec + 9 * DAY);
  assert.equal(startAtFor(trial(0.01), NOW), null); // under an hour: start now
  assert.equal(startAtFor({ ...trial(9), status: "expired" }, NOW), null);
  assert.equal(startAtFor(null, NOW), null);
});

test("authenticated (first charge later): linked, trial access unchanged", () => {
  const row = syncSubscription(trial(9), sub({ status: "authenticated", current_end: null, paid_count: 0 }), "yearly", U, NOW);
  assert.equal(row.plan, "trial");
  assert.equal(row.current_period_end, trial(9).current_period_end);
  assert.equal(row.provider_ref, "sub_A");
  assert.equal(row.provider_status, "authenticated");
});

test("active: paid until the renewal date plus grace", () => {
  const row = syncSubscription(trial(0), sub({}), "monthly", U, NOW);
  assert.equal(row.plan, "monthly");
  assert.equal(row.status, "active");
  assert.equal(row.current_period_end, new Date((nowSec + (30 + GRACE_DAYS) * DAY) * 1000).toISOString());
  assert.equal(syncSubscription(trial(0), sub({}), "founding", U, NOW).plan, "yearly");
});

test("a cancel at cycle end survives later syncs of the still-active subscription", () => {
  const paid = syncSubscription(trial(0), sub({}), "monthly", U, NOW);
  const cancelled = { ...paid, status: "cancelled", cancelled_at: new Date(NOW).toISOString() };
  const again = syncSubscription(cancelled, sub({}), "monthly", U, NOW);
  assert.equal(again.status, "cancelled");
});

test("an out-of-date fetch never shortens a paid period", () => {
  const paid = syncSubscription(trial(0), sub({ current_end: nowSec + 60 * DAY }), "monthly", U, NOW);
  const older = syncSubscription(paid, sub({ current_end: nowSec + 30 * DAY }), "monthly", U, NOW);
  assert.equal(older.current_period_end, paid.current_period_end);
});

test("halted ends access at the renewal date without grace; cancelled keeps paid days", () => {
  const paid = syncSubscription(trial(0), sub({}), "monthly", U, NOW);
  const halted = syncSubscription(paid, sub({ status: "halted", current_end: nowSec - DAY }), "monthly", U, NOW);
  assert.equal(halted.status, "cancelled");
  assert.equal(halted.current_period_end, new Date((nowSec - DAY) * 1000).toISOString());
  const revived = syncSubscription(halted, sub({ current_end: nowSec + 29 * DAY, paid_count: 2 }), "monthly", U, NOW);
  assert.equal(revived.status, "active"); // paid the due amount after a halt
  const cancelled = syncSubscription(paid, sub({ status: "cancelled" }), "monthly", U, NOW);
  assert.equal(cancelled.current_period_end, new Date((nowSec + 30 * DAY) * 1000).toISOString());
});

test("cancelling before the first charge keeps the trial days", () => {
  const linked = syncSubscription(trial(9), sub({ status: "authenticated", current_end: null, paid_count: 0 }), "yearly", U, NOW);
  const row = syncSubscription(linked, sub({ status: "cancelled", current_end: null, paid_count: 0 }), "yearly", U, NOW);
  assert.equal(row.plan, "trial");
  assert.equal(row.status, "cancelled");
  assert.equal(row.current_period_end, trial(9).current_period_end);
});

test("an old subscription ending never cancels a newer one; created/paused are ignored", () => {
  const paid = syncSubscription(trial(0), sub({ id: "sub_NEW" }), "monthly", U, NOW);
  assert.equal(syncSubscription(paid, sub({ id: "sub_OLD", status: "cancelled" }), "monthly", U, NOW), null);
  assert.equal(syncSubscription(paid, sub({ status: "created" }), "monthly", U, NOW), null);
  assert.equal(syncSubscription(paid, sub({ id: "sub_NEW", status: "paused" }), "monthly", U, NOW), null);
  // a new live subscription does take over
  assert.equal(syncSubscription(paid, sub({ id: "sub_NEWER", status: "active" }), "yearly", U, NOW).provider_ref, "sub_NEWER");
});

test("a person with no row yet gets one when their payment goes through", () => {
  const row = syncSubscription(null, sub({}), "yearly", U, NOW);
  assert.equal(row.user_id, U);
  assert.equal(row.plan, "yearly");
  assert.equal(row.status, "active");
});
