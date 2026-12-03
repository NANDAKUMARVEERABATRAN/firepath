import { NextResponse } from "next/server";
import { razorpayConfig, verifyWebhookSignature } from "@/lib/razorpay";
import { adminClient, syncFromRazorpay } from "@/lib/paymentsServer";

export const dynamic = "force-dynamic";

/**
 * Razorpay webhook (Dashboard → Webhooks → https://<domain>/api/razorpay/webhook, with a secret = RAZORPAY_WEBHOOK_SECRET).
 * Subscribe to the subscription.* events. The payload only tells us which subscription changed; the current state
 * is fetched from the API, so retries and out-of-order delivery are harmless. A non-2xx answer makes Razorpay retry.
 */
export async function POST(request: Request) {
  const config = razorpayConfig();
  const db = adminClient();
  if (!config?.webhookSecret || !db) return NextResponse.json({ error: "not configured" }, { status: 503 });

  const raw = await request.text();
  if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature"), config.webhookSecret)) {
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  }
  let body: { event?: string; payload?: { subscription?: { entity?: { id?: string; notes?: { user_id?: string } } } } };
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }

  const event = String(body.event ?? "");
  const entity = body.payload?.subscription?.entity;
  const eventId = request.headers.get("x-razorpay-event-id");
  if (eventId) {
    await db.from("payment_events").upsert(
      { id: eventId, event, subscription_id: entity?.id ?? null, user_id: entity?.notes?.user_id ?? null },
      { onConflict: "id", ignoreDuplicates: true },
    );
  }
  if (!event.startsWith("subscription.") || !entity?.id) return NextResponse.json({ ok: true, ignored: true });

  try {
    const result = await syncFromRazorpay(config, db, entity.id);
    if (!result.ok) console.warn("webhook sync skipped:", result.reason, entity.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("webhook sync failed", error);
    return NextResponse.json({ error: "sync failed" }, { status: 500 });
  }
}
