import { razorpayApi, razorpayConfig } from "@/lib/razorpay";
import { adminClient, loadRow, signedInUser, syncFromRazorpay } from "@/lib/paymentsServer";

export const dynamic = "force-dynamic";

/**
 * Cancel a Razorpay-linked plan. A plan that has been charged is cancelled at the end of the paid period (access
 * continues until then, no more charges); one that hasn't been charged yet (still in trial) is cancelled now and the
 * trial days are kept. Trials without Razorpay use the cancel_subscription() database function instead.
 */
export async function POST(request: Request) {
  const config = razorpayConfig();
  const { user, respond } = await signedInUser();
  const db = adminClient();
  if (!config || !db) return respond({ message: "Payments are not set up." }, 503);
  if (!user) return respond({ message: "Please sign in again." }, 401);
  const body = await request.json().catch(() => ({}));
  const reason = String(body?.reason ?? "").slice(0, 500);

  try {
    const row = await loadRow(db, user.id);
    if (!row?.provider_ref) return respond({ message: "No paid plan to cancel." }, 404);
    if (row.status === "cancelled") return respond({ ok: true, row });
    const charged = row.provider_status === "active" || row.provider_status === "pending";
    await razorpayApi(config, `/subscriptions/${encodeURIComponent(row.provider_ref)}/cancel`, { method: "POST", body: { cancel_at_cycle_end: charged ? 1 : 0 } });
    const now = new Date().toISOString();
    const { error } = await db.from("subscriptions").update({ status: "cancelled", cancel_reason: reason, cancelled_at: now, updated_at: now }).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    if (!charged) await syncFromRazorpay(config, db, row.provider_ref, user.id);
    return respond({ ok: true, row: await loadRow(db, user.id) });
  } catch (error) {
    console.error("cancel failed", error);
    return respond({ message: "Could not cancel right now. Please try again in a minute — nothing extra will be charged meanwhile." }, 502);
  }
}
