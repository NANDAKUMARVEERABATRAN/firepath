import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Razorpay Subscriptions (server only — never import from a client component).
 *
 * Env (all server-only):
 *   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET      API keys (test keys start rzp_test_, live keys rzp_live_)
 *   RAZORPAY_WEBHOOK_SECRET                   the secret typed when creating the webhook in the dashboard
 *   RAZORPAY_PLAN_MONTHLY, RAZORPAY_PLAN_YEARLY, RAZORPAY_PLAN_FOUNDING   plan ids (plan_...)
 *
 * Design: Razorpay is the source of truth. Checkout success and every webhook only tell us WHICH subscription
 * changed; we then fetch that subscription from the API and copy its state into public.subscriptions with
 * syncSubscription(). Fetching fresh means late or out-of-order webhooks can never roll a row back.
 */

export type PlanKey = "monthly" | "yearly" | "founding";

/** How many billing cycles a subscription runs before it completes (Razorpay requires a number). */
export const TOTAL_COUNT: Record<PlanKey, number> = { monthly: 120, yearly: 10, founding: 3 };

/** Extra days of access after a renewal date, so a slow or retried charge never locks a paying person out. */
export const GRACE_DAYS = 3;

export type RazorpaySubscription = {
  id: string;
  plan_id: string;
  status: "created" | "authenticated" | "active" | "pending" | "halted" | "cancelled" | "completed" | "expired" | "paused";
  current_start?: number | null;
  current_end?: number | null;
  charge_at?: number | null;
  start_at?: number | null;
  paid_count?: number;
  notes?: Record<string, string> | null;
};

/** The parts of public.subscriptions that sync reads and writes. */
export type SubRow = {
  user_id: string;
  plan: "trial" | "monthly" | "yearly";
  status: "active" | "cancelled" | "expired" | "paused";
  current_period_end: string;
  trial_started_at: string | null;
  provider: "razorpay" | null;
  provider_ref: string | null;
  provider_plan: PlanKey | null;
  provider_status: string | null;
  cancelled_at?: string | null;
};

export function razorpayConfig(env: Record<string, string | undefined> = process.env) {
  const keyId = env.RAZORPAY_KEY_ID, keySecret = env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  const plans: Partial<Record<PlanKey, string>> = {};
  if (env.RAZORPAY_PLAN_MONTHLY) plans.monthly = env.RAZORPAY_PLAN_MONTHLY;
  if (env.RAZORPAY_PLAN_YEARLY) plans.yearly = env.RAZORPAY_PLAN_YEARLY;
  if (env.RAZORPAY_PLAN_FOUNDING) plans.founding = env.RAZORPAY_PLAN_FOUNDING;
  return { keyId, keySecret, webhookSecret: env.RAZORPAY_WEBHOOK_SECRET ?? null, plans };
}
export type RazorpayConfig = NonNullable<ReturnType<typeof razorpayConfig>>;

export const planKeyFor = (planId: string, plans: Partial<Record<PlanKey, string>>): PlanKey | null =>
  (Object.entries(plans).find(([, id]) => id === planId)?.[0] as PlanKey | undefined) ?? null;

/** Which plan a checkout should use: founding members asking for yearly get the founding plan when it exists. */
export function choosePlan(wanted: "monthly" | "yearly", isFoundingMember: boolean, plans: Partial<Record<PlanKey, string>>): PlanKey | null {
  if (wanted === "yearly" && isFoundingMember && plans.founding) return "founding";
  return plans[wanted] ? wanted : null;
}

/**
 * When billing should start. Someone with paid-for or trial days left keeps them: the first charge waits until
 * those days run out. Razorpay needs start_at to be in the future, so anything within an hour starts now.
 */
export function startAtFor(row: Pick<SubRow, "current_period_end" | "status" | "plan"> | null, now = Date.now()): number | null {
  if (!row || row.status === "expired") return null;
  const end = new Date(row.current_period_end).getTime();
  if (!Number.isFinite(end) || end - now < 3600_000) return null;
  return Math.floor(end / 1000);
}

const hmacHex = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");
function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, "utf8"), y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checkout success for a subscription: signature = HMAC_SHA256(payment_id + "|" + subscription_id, key_secret). */
export const verifyCheckoutSignature = (paymentId: string, subscriptionId: string, signature: string, keySecret: string) =>
  Boolean(paymentId && subscriptionId && signature) && safeEqualHex(hmacHex(keySecret, `${paymentId}|${subscriptionId}`), signature);

/** Webhooks: X-Razorpay-Signature = HMAC_SHA256(raw request body, webhook secret). Always verify the RAW body. */
export const verifyWebhookSignature = (rawBody: string, signature: string | null, webhookSecret: string) =>
  Boolean(signature) && safeEqualHex(hmacHex(webhookSecret, rawBody), signature ?? "");

const iso = (unixSeconds: number) => new Date(unixSeconds * 1000).toISOString();
const plusDays = (unixSeconds: number, days: number) => iso(unixSeconds + days * 86400);

/**
 * Pure: the new row for a fresh Razorpay subscription, or null when nothing should change.
 * - A different subscription than the one on file only takes over when it is live (authenticated/active);
 *   an old one being cancelled must never cancel the new one.
 * - authenticated (first charge scheduled later, e.g. after the trial): link it, keep current access.
 * - active/pending: paid Pro until current_end + grace. A local "cancelled" (cancel at cycle end) is kept.
 * - halted (charges failed): access ends at current_end, no grace. cancelled/completed/expired: access until current_end.
 */
export function syncSubscription(row: SubRow | null, sub: RazorpaySubscription, planKey: PlanKey, userId: string, now = Date.now()): SubRow | null {
  const same = row?.provider_ref === sub.id;
  const live = sub.status === "authenticated" || sub.status === "active" || sub.status === "pending";
  if (row && row.provider_ref && !same && !live) return null; // stale subscription
  if (sub.status === "created" || sub.status === "paused") return null; // not paid yet / not used by FIREpath

  const plan = planKey === "monthly" ? "monthly" : "yearly";
  const base: SubRow = row ?? {
    user_id: userId, plan: "trial", status: "expired", current_period_end: new Date(now).toISOString(),
    trial_started_at: null, provider: null, provider_ref: null, provider_plan: null, provider_status: null,
  };
  const linked = { ...base, provider: "razorpay" as const, provider_ref: sub.id, provider_plan: planKey, provider_status: sub.status };

  if (sub.status === "authenticated") return linked;

  if (sub.status === "active" || sub.status === "pending") {
    const end = sub.current_end ? plusDays(sub.current_end, GRACE_DAYS) : base.current_period_end;
    // The person cancelled at cycle end (Razorpay still says active until then). A halted plan that got paid is live again.
    const keepCancelled = same && base.status === "cancelled" && base.provider_status !== "halted";
    const later = new Date(end).getTime() > new Date(base.current_period_end).getTime() || !same ? end : base.current_period_end;
    return { ...linked, plan, status: keepCancelled ? "cancelled" : "active", current_period_end: later, ...(keepCancelled ? {} : { cancelled_at: null }) };
  }

  // halted, cancelled, completed, expired
  // Never charged (e.g. cancelled during the trial before billing started): keep whatever access they already had.
  if (!sub.current_end) return { ...linked, status: "cancelled", cancelled_at: base.cancelled_at ?? new Date(now).toISOString() };
  const paidUntil = iso(sub.current_end);
  const end = sub.status === "halted"
    ? paidUntil
    : new Date(Math.min(new Date(base.current_period_end).getTime(), sub.current_end * 1000)).toISOString();
  return {
    ...linked, plan: base.plan === "trial" && !sub.paid_count ? "trial" : plan, status: "cancelled", current_period_end: end,
    cancelled_at: base.cancelled_at ?? new Date(now).toISOString(),
  };
}

/** Minimal Razorpay REST client (Basic auth with key id + secret). */
export async function razorpayApi<T>(config: RazorpayConfig, path: string, init?: { method?: "GET" | "POST"; body?: unknown }): Promise<T> {
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64")}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.description ?? `Razorpay error ${response.status}`);
  return data as T;
}
