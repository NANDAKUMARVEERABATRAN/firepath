import { NEEDS } from "./spendingCheckup.ts";

/**
 * Budget helpers for the This month page: safe-to-spend, limits suggested from the person's own history,
 * and the needs / wants / savings split. Pure functions, so they're testable.
 */

const round100 = (v: number) => Math.max(0, Math.round(v / 100) * 100);

export type SafeToSpend = { limitTotal: number; spentInLimits: number; left: number; daysLeft: number; perDay: number; over: boolean };

/** What's left this month in the categories that have a limit, and how much a day that allows. */
export function safeToSpend(limits: Record<string, number>, spent: Record<string, number>, today = new Date()): SafeToSpend | null {
  const limited = Object.entries(limits).filter(([, v]) => v > 0);
  if (!limited.length) return null;
  const limitTotal = limited.reduce((s, [, v]) => s + v, 0);
  const spentInLimits = limited.reduce((s, [k]) => s + Math.max(0, spent[k] ?? 0), 0);
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const daysLeft = daysInMonth - today.getDate() + 1; // today included
  const left = limitTotal - spentInLimits;
  return { limitTotal, spentInLimits, left, daysLeft, perDay: left > 0 ? left / daysLeft : 0, over: left < 0 };
}

/**
 * Limits from the last (up to 3) months: the average per category, rounded to 100.
 * Wants the person hasn't marked "I value this" get a gentle 10% trim; needs and valued categories keep the average.
 */
export function smartLimits(previousMonths: Record<string, number>[], valued: string[], categories: string[]): Record<string, number> {
  const months = previousMonths.filter(m => Object.values(m).some(v => v > 0));
  if (!months.length) return {};
  return Object.fromEntries(categories.map(c => {
    const avg = months.reduce((s, m) => s + Math.max(0, m[c] ?? 0), 0) / months.length;
    const trim = NEEDS.has(c) || c === "donation" || valued.includes(c) ? 1 : 0.9; // giving is never trimmed by us
    return [c, round100(avg * trim)];
  }));
}

export type Split = { needs: number; wants: number; savings: number; base: number; needsPct: number; wantsPct: number; savingsPct: number; verdict: string };

/**
 * Needs (essentials + EMIs), wants (everything else spent) and savings (invested, incl. EPF/NPS from salary)
 * as shares of what was earned. The popular 50/30/20 guide is shown for reference, not as a rule.
 */
export function needsWantsSavings(byCategory: Record<string, number>, emis: number, savings: number, earned: number): Split | null {
  if (earned <= 0) return null;
  let needs = Math.max(0, emis), wants = 0;
  for (const [c, v] of Object.entries(byCategory)) { if (NEEDS.has(c)) needs += Math.max(0, v); else wants += Math.max(0, v); }
  const s = Math.max(0, savings);
  const pct = (v: number) => (v / earned) * 100;
  const savingsPct = pct(s), wantsPct = pct(wants), needsPct = pct(needs);
  const verdict = savingsPct >= 30 ? "🚀 FIRE pace: you’re saving 30%+ of what you earn."
    : savingsPct >= 20 ? "✅ Healthy: 20%+ saved, right on the classic 50/30/20 guide."
    : wantsPct > 30 ? "👀 Wants are above 30%. Trimming one or two would lift your savings."
    : needsPct > 60 ? "🏠 Needs and EMIs take over 60%. Closing a loan or lowering a big fixed cost helps most."
    : "🌱 Aim to save at least 20% of what you earn. Every step counts.";
  return { needs, wants, savings: s, base: earned, needsPct, wantsPct, savingsPct, verdict };
}

export type LimitSuggestion = { category: string; limit: number; average: number; suggested: number; months: number };

/**
 * Limits to review: categories with a limit where the last (up to 3) months averaged clearly above it,
 * usually because prices went up. Needs at least 2 months of history; flags a gap of 5%+ and at least 500.
 * The suggestion is the average rounded up to the next 100. Biggest gap first.
 */
export function limitSuggestions(limits: Record<string, number>, previousMonths: Record<string, number>[]): LimitSuggestion[] {
  const months = previousMonths.slice(0, 3).filter(m => Object.values(m).some(v => v > 0));
  if (months.length < 2) return [];
  return Object.entries(limits)
    .filter(([, limit]) => limit > 0)
    .map(([category, limit]) => {
      const average = months.reduce((s, m) => s + Math.max(0, m[category] ?? 0), 0) / months.length;
      return { category, limit, average, suggested: Math.ceil(average / 100) * 100, months: months.length };
    })
    .filter(s => s.average >= s.limit * 1.05 && s.average - s.limit >= 500)
    .sort((a, b) => (b.average - b.limit) - (a.average - a.limit));
}
