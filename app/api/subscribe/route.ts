import { choosePlan, razorpayApi, razorpayConfig, startAtFor, TOTAL_COUNT, type RazorpaySubscription } from "@/lib/razorpay";
import { adminClient, loadRow, signedInUser } from "@/lib/paymentsServer";

export const dynamic = "force-dynamic";

/**
 * Start a paid plan: creates a Razorpay subscription and returns what Checkout needs.
 * Trial or already-paid days are kept — the first charge waits until they run out.
 * Founding members asking for yearly get the founding plan (₹599/year for 3 years).
 * Setup steps: README → "Payments (Razorpay)".
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const wanted = body?.plan === "monthly" ? "monthly" : "yearly";
  const config = razorpayConfig();
  const { user, respond } = await signedInUser();
  if (!config) return respond({ message: `Online payments for the ${wanted} plan open very soon. Nothing has been charged, and your data stays safe until then.` }, 503);
  if (!user) return respond({ message: "Please sign in first." }, 401);
  const db = adminClient();
  if (!db) return respond({ message: "Payments are not fully set up yet (server key missing). Nothing has been charged." }, 503);

  try {
    const row = await loadRow(db, user.id);
    const live = row?.provider_ref && row.status === "active" && ["active", "authenticated", "pending"].includes(row.provider_status ?? "");
    if (live) return respond({ message: "You already have a plan. Manage it on the Subscription page." }, 409);

    const { data: founding } = await db.from("founding_members").select("spot").eq("user_id", user.id).maybeSingle();
    const planKey = choosePlan(wanted, Boolean(founding?.spot), config.plans);
    if (!planKey) return respond({ message: "This plan isn't available yet. Nothing has been charged." }, 503);

    const startAt = startAtFor(row);
    const sub = await razorpayApi<RazorpaySubscription>(config, "/subscriptions", {
      method: "POST",
      body: {
        plan_id: config.plans[planKey], total_count: TOTAL_COUNT[planKey], quantity: 1, customer_notify: 1,
        ...(startAt ? { start_at: startAt } : {}),
        notes: { user_id: user.id, plan_key: planKey },
      },
    });
    return respond({ keyId: config.keyId, subscriptionId: sub.id, planKey, startsAt: startAt ? new Date(startAt * 1000).toISOString() : null, email: user.email ?? "" });
  } catch (error) {
    console.error("subscribe failed", error);
    return respond({ message: "Could not start checkout. Nothing has been charged — please try again in a minute." }, 502);
  }
}
