import type { SupabaseClient } from "@supabase/supabase-js";

/** Saves the chosen money rule to the profile (migration 0040) and to this device (works before the migration). */
export async function saveMoneyRule(supabase: SupabaseClient, userId: string, id: string): Promise<{ synced: boolean }> {
  const since = new Date().toLocaleDateString("en-CA");
  try { window.localStorage.setItem(`ff-money-rule-${userId}`, JSON.stringify({ id, since })); } catch { /* storage unavailable */ }
  const { error } = await supabase.from("financial_profiles").update({ money_rule: id, money_rule_since: since, updated_at: new Date().toISOString() }).eq("user_id", userId);
  return { synced: !error };
}
