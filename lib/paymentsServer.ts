import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { planKeyFor, razorpayApi, syncSubscription, type RazorpayConfig, type RazorpaySubscription, type SubRow } from "@/lib/razorpay";

/** The signed-in user from the auth cookie (verified with Supabase), plus a respond() that keeps refreshed cookies. */
export async function signedInUser() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const headers = new Headers();
  const respond = (body: unknown, status = 200) => {
    const response = NextResponse.json(body, { status });
    headers.forEach((value, name) => response.headers.set(name, value));
    return response;
  };
  if (!url || !key) return { user: null, respond };
  const cookieStore = await cookies();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(cookiesToSet, extra) {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        Object.entries(extra).forEach(([name, value]) => headers.set(name, value));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  return { user, respond };
}

/** Service-role client: bypasses RLS, so only use it after checking who the change is for. */
export function adminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

const ROW_COLUMNS = "user_id, plan, status, current_period_end, trial_started_at, provider, provider_ref, provider_plan, provider_status, cancelled_at";

export async function loadRow(db: SupabaseClient, userId: string) {
  const { data, error } = await db.from("subscriptions").select(ROW_COLUMNS).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as SubRow | null) ?? null;
}

/**
 * Fetch a subscription from Razorpay and copy its state into public.subscriptions.
 * `expectUser`, when given, must match the subscription's notes.user_id (checkout verify).
 */
export async function syncFromRazorpay(config: RazorpayConfig, db: SupabaseClient, subscriptionId: string, expectUser?: string) {
  const sub = await razorpayApi<RazorpaySubscription>(config, `/subscriptions/${encodeURIComponent(subscriptionId)}`);
  const userId = sub.notes?.user_id;
  if (!userId) return { ok: false as const, reason: "no user on subscription" };
  if (expectUser && userId !== expectUser) return { ok: false as const, reason: "subscription belongs to someone else" };
  const planKey = planKeyFor(sub.plan_id, config.plans);
  if (!planKey) return { ok: false as const, reason: `unknown plan ${sub.plan_id}` };

  const row = await loadRow(db, userId);
  const next = syncSubscription(row, sub, planKey, userId);
  if (next) {
    const { error } = await db.from("subscriptions").upsert({ ...next, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    if (next.status === "active" && (sub.paid_count ?? 0) >= 1) await db.rpc("award_referral_paid", { friend: userId });
  }
  return { ok: true as const, userId, row: next ?? row };
}
