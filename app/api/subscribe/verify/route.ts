import { razorpayConfig, verifyCheckoutSignature } from "@/lib/razorpay";
import { adminClient, signedInUser, syncFromRazorpay } from "@/lib/paymentsServer";

export const dynamic = "force-dynamic";

/** Called by the browser right after Razorpay Checkout succeeds, so Pro switches on without waiting for the webhook. */
export async function POST(request: Request) {
  const config = razorpayConfig();
  const { user, respond } = await signedInUser();
  const db = adminClient();
  if (!config || !db) return respond({ message: "Payments are not set up." }, 503);
  if (!user) return respond({ message: "Please sign in again." }, 401);

  const body = await request.json().catch(() => ({}));
  const paymentId = String(body?.razorpay_payment_id ?? ""), subscriptionId = String(body?.razorpay_subscription_id ?? ""), signature = String(body?.razorpay_signature ?? "");
  if (!verifyCheckoutSignature(paymentId, subscriptionId, signature, config.keySecret)) return respond({ message: "We couldn't confirm this payment. If money was taken, it will show up within a few minutes." }, 400);

  try {
    const result = await syncFromRazorpay(config, db, subscriptionId, user.id);
    if (!result.ok) return respond({ message: "We couldn't confirm this payment. If money was taken, it will show up within a few minutes." }, 400);
    return respond({ ok: true, plan: result.row?.plan, status: result.row?.status, providerStatus: result.row?.provider_status, currentPeriodEnd: result.row?.current_period_end });
  } catch (error) {
    console.error("verify failed", error);
    return respond({ message: "Payment received — we're still confirming it. Pro will switch on within a few minutes." }, 202);
  }
}
