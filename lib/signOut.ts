import type { SupabaseClient } from "@supabase/supabase-js";

/** Keys that hold no personal data and can stay after sign-out (just the chosen country). */
const KEEP = new Set(["ff-country"]);

/**
 * Remove this person's data from the device: everything FIREpath keeps in the browser (tax planner inputs,
 * calculator numbers, reminders state…). Shared family phones are common, so the next person sees nothing.
 */
export function clearLocalData() {
  try { Object.keys(window.localStorage).filter(key => key.startsWith("ff-") && !KEEP.has(key)).forEach(key => window.localStorage.removeItem(key)); } catch { /* storage unavailable */ }
  try { window.sessionStorage.clear(); } catch { /* storage unavailable */ }
}

/** Stop phone reminders for this account on this device (must run while still signed in, so the row can be deleted). */
async function removePushSubscription(supabase: SupabaseClient) {
  try {
    if (!("serviceWorker" in navigator)) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    await supabase.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
    await subscription.unsubscribe();
  } catch { /* best effort */ }
}

/** Full sign-out: device reminders off, server session ended, local data cleared, back to the start page. */
export async function signOutEverywhereOnDevice(supabase: SupabaseClient): Promise<string | null> {
  await removePushSubscription(supabase);
  const { error } = await supabase.auth.signOut();
  clearLocalData();
  if (error) return error.message;
  window.location.replace("/"); // a full reload also drops any figures still held in memory by the page
  return null;
}
