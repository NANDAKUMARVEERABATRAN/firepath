import type { SupabaseClient } from "@supabase/supabase-js";
import { yearsToTarget } from "./freedomPath.ts";

/**
 * Family FIRE: up to 4 adults plan financial freedom together.
 * Each member's app publishes a small summary of their numbers (a "share"); family members can read the shares,
 * never each other's raw portfolio or monthly logs. A member can choose to share progress only (no amounts).
 */

/**
 * Family FIRE is switched OFF: each person tracks plain FIRE, and their own plan already covers the family’s
 * spending. Flip to true to bring back /family, the Home family strip, invites and family XP (code and tables are kept).
 */
export const FAMILY_FIRE_ENABLED = false;

export const MAX_MEMBERS = 4;
/** A family invite code remembered from ?join=CODE until the person is signed in and on /family. */
export const FAMILY_JOIN_KEY = "ff-family-join";
/** family = the family's spending was entered once (use the largest figure); separate = each entered their own (add them up). */
export type SpendingMode = "family" | "separate";

export type ShareData = {
  amounts: boolean;
  currency: "INR" | "AED" | "USD";
  age: number | null;
  // Only when amounts = true:
  portfolio?: number; // FIRE-accessible investments
  netWorth?: number;
  investing?: number; // per month, incl. invested bonuses
  targetExpenses?: number; // monthly spending the FIRE number is built on
  // Always shared:
  withdrawalRate: number; // %
  realRate: number; // expected return − inflation, %
  fireProgress: number; // % of their own FIRE number
  yearsToFire: number | null; // on their own
  score: number;
  xp: number;
  rank: string;
  streak: number;
  loggedMonths: string[]; // YYYY-MM-01, real (not auto-filled) logs, last 12
};

export type Member = { user_id: string; display_name: string; share_amounts: boolean; data: ShareData | null; updated_at: string | null };
export type Household = { id: string; name: string | null; spending_mode: SpendingMode; invite_code: string; members: Member[] };

export const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
const prevMonth = (key: string) => { const [y, m] = key.split("-").map(Number); return monthKey(new Date(y, m - 2, 1)); };

/** Strips amounts when the member shares progress only, so they are never stored. */
export function privateShare(data: ShareData): ShareData {
  if (data.amounts) return data;
  const { portfolio: _p, netWorth: _n, investing: _i, targetExpenses: _t, ...rest } = data;
  return { ...rest, amounts: false };
}

/**
 * Months in a row (ending this month, or last month while this one is still open) in which EVERY member logged.
 * The family streak only counts with 2+ members who have shared.
 */
export function familyStreak(members: Pick<Member, "data">[], now = new Date()): number {
  const sets = members.map(m => new Set(m.data?.loggedMonths ?? []));
  if (sets.length < 2) return 0;
  const all = (key: string) => sets.every(s => s.has(key));
  let key = monthKey(now);
  if (!all(key)) key = prevMonth(key);
  let streak = 0;
  while (all(key) && streak < 120) { streak += 1; key = prevMonth(key); }
  return streak;
}

/** Months in the last 12 where everyone logged (feeds +XP on the Journey). */
export function familyMonths(members: Pick<Member, "data">[], now = new Date()): number {
  const sets = members.map(m => new Set(m.data?.loggedMonths ?? []));
  if (sets.length < 2) return 0;
  let key = monthKey(now), count = 0;
  for (let i = 0; i < 12; i += 1) { if (sets.every(s => s.has(key))) count += 1; key = prevMonth(key); }
  return count;
}

export type FamilyPlan = {
  ready: boolean; // every member shares amounts and there are 2+
  missing: string[]; // names of members who share progress only or haven't opened the app yet
  targetExpenses: number;
  fireTarget: number;
  portfolio: number;
  investing: number;
  netWorth: number;
  progress: number; // %
  yearsToFire: number | null;
  fireYear: number | null;
  fastestAlone: number | null; // the quickest member's years on their own
};

/** The family's combined freedom number and date. Conservative: the lowest withdrawal and real return among members. */
export function familyPlan(members: Member[], mode: SpendingMode, now = new Date()): FamilyPlan {
  const missing = members.filter(m => !m.data?.amounts).map(m => m.display_name || "A member");
  const withNumbers = members.filter(m => m.data?.amounts);
  const sum = (pick: (d: ShareData) => number | undefined) => withNumbers.reduce((s, m) => s + Math.max(0, pick(m.data as ShareData) ?? 0), 0);
  const spends = withNumbers.map(m => Math.max(0, m.data?.targetExpenses ?? 0));
  const targetExpenses = mode === "family" ? Math.max(0, ...spends) : spends.reduce((a, b) => a + b, 0);
  const shared = members.filter(m => m.data).map(m => m.data as ShareData);
  const withdrawal = shared.length ? Math.min(...shared.map(d => d.withdrawalRate || 3.5)) : 3.5;
  const realRate = shared.length ? Math.min(...shared.map(d => d.realRate)) : 4;
  const fireTarget = targetExpenses > 0 && withdrawal > 0 ? (targetExpenses * 12) / (withdrawal / 100) : 0;
  const portfolio = sum(d => d.portfolio), investing = sum(d => d.investing), netWorth = withNumbers.reduce((s, m) => s + (m.data?.netWorth ?? 0), 0);
  const years = yearsToTarget(portfolio, investing, fireTarget, realRate);
  const alone = shared.map(d => d.yearsToFire).filter((y): y is number => y !== null);
  return {
    ready: members.length >= 2 && missing.length === 0,
    missing, targetExpenses, fireTarget, portfolio, investing, netWorth,
    progress: fireTarget > 0 ? Math.min(100, (portfolio / fireTarget) * 100) : 0,
    yearsToFire: years,
    fireYear: years === null ? null : now.getFullYear() + Math.ceil(years),
    fastestAlone: alone.length ? Math.min(...alone) : null,
  };
}

/* ---------------- Supabase calls (browser) ---------------- */

/** The person's family with every member's share, or null when they aren't in one (or the tables don't exist yet). */
export async function loadHousehold(supabase: SupabaseClient, userId: string): Promise<Household | null> {
  const me = await supabase.from("household_members").select("household_id").eq("user_id", userId).maybeSingle();
  if (me.error || !me.data) return null;
  const id = me.data.household_id as string;
  const [house, members, shares] = await Promise.all([
    supabase.from("households").select("id, name, spending_mode, invite_code").eq("id", id).maybeSingle(),
    supabase.from("household_members").select("user_id, display_name, share_amounts").eq("household_id", id).order("joined_at"),
    supabase.from("household_shares").select("user_id, data, updated_at").eq("household_id", id),
  ]);
  if (!house.data) return null;
  const byUser = new Map((shares.data ?? []).map(s => [s.user_id as string, s]));
  return {
    id, name: house.data.name, spending_mode: house.data.spending_mode === "separate" ? "separate" : "family", invite_code: house.data.invite_code,
    members: (members.data ?? []).map(m => ({
      user_id: m.user_id, display_name: m.display_name ?? "", share_amounts: m.share_amounts !== false,
      data: (byUser.get(m.user_id)?.data as ShareData | undefined) ?? null, updated_at: byUser.get(m.user_id)?.updated_at ?? null,
    })),
  };
}

/** Publish (or refresh) my share. Quietly does nothing when I'm not in a family. */
export async function publishShare(supabase: SupabaseClient, userId: string, householdId: string, data: ShareData): Promise<void> {
  await supabase.from("household_shares").upsert({ user_id: userId, household_id: householdId, data: privateShare(data), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
}
