import type { FinancialState } from "./financialState.ts";
import { getBadges, getFireScore, getInvestmentStreak, targetExpenses, type FinancialProfile } from "./fireScore.ts";
import { investingPerMonth } from "./extraInvesting.ts";
import { getFreedomMetrics, getFreedomPath, getRank, getXp, type PathLevel, type XpInput } from "./freedomPath.ts";
import { analyzeGoal } from "./goals.ts";
import { getProgressSummary } from "./progress.ts";
import { principlesInAction } from "./bookCoach.ts";
import { getLearningStreak } from "./learningStreak.ts";
import { ruleById, ruleProgress } from "./moneyRule.ts";
import type { ShareData } from "./household.ts";

/**
 * The XP inputs for a person — one definition shared by Home, the account summary and the family page,
 * so XP is the same number everywhere.
 */
export function xpInputFor(state: FinancialState, profile: FinancialProfile, path: PathLevel[], badgesEarned: number, streak: number, familyMonths = 0): XpInput {
  const activeGoals = state.goals.filter(goal => !goal.completed_at);
  const goalProgress = activeGoals.length ? activeGoals.reduce((sum, goal) => sum + analyzeGoal(goal).progress, 0) / activeGoals.length : 0;
  const leaksPlugged = Object.keys(state.cutPlan?.items ?? {}).length;
  return {
    levelsCleared: path.filter(level => level.cleared).length,
    badgesEarned,
    checkins: state.checkins.filter(c => !c.auto_filled).length, // auto-filled months earn no XP until confirmed
    investmentStreak: streak,
    lessonsCompleted: state.lessons.length,
    lessonsCorrect: state.lessons.filter(lesson => lesson.answered_correctly).length,
    goalsCreated: state.goals.length,
    goalsCompleted: state.goals.filter(goal => goal.completed_at).length,
    goalProgressPercent: goalProgress,
    whySet: state.why.reasons.length > 0,
    leaksPlugged,
    // Book ideas put into practice (same rules as the Principles card on Home).
    principlesApplied: principlesInAction({
      streak,
      savingsRates: state.checkins.map(r => { const e = r.income + r.salary_savings; return e > 0 ? ((e - r.expenses) / e) * 100 : 0; }),
      emergencyMonths: getFireScore(profile).emergencyMonths,
      highInterestDebt: profile.highInterestDebt ?? 0,
      hasInvestments: state.accounts.some(a => a.kind === "asset" && a.category === "investment") || (profile.investableAssets ?? 0) > 0,
      protectedCover: Boolean(profile.has_health_insurance && (profile.health_cover_amount ?? 0) > 0 && (!profile.has_dependents || (profile.has_term_insurance && (profile.term_cover_amount ?? 0) > 0))),
      leaksPlugged,
      definedEnough: Boolean(state.plan.retirement_expenses || state.why.dreamAge),
    }).filter(p => p.earned).length,
    familyMonths,
    learningStreakBest: getLearningStreak(state.lessons.map(l => l.completed_at)).best,
    ruleKeptMonths: (() => { const rule = ruleById(state.moneyRule?.id); return rule ? ruleProgress(rule, state.checkins).kept : 0; })(),
    loansClosed: state.accounts.filter(a => a.kind === "liability" && a.current_value <= 0).length,
  };
}

/** Everything a user has built in FIREpath — shown before they cancel, so they see what they'd leave behind. */
export function getGameSummary(state: FinancialState, familyMonths = 0) {
  const profile = state.scoreProfile;
  if (!profile) return null;
  const options = { retirementAge: state.plan.retirement_age, expectedReturn: state.plan.expected_return, inflation: state.plan.inflation_rate };
  const path = getFreedomPath(profile, options);
  const streak = getInvestmentStreak(state.checkins.map(row => ({ month_start: row.month_start, invested: row.invested })));
  const badges = getBadges(profile, streak).filter(badge => badge.earned || state.badgeKeys.includes(badge.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")));
  const activeGoals = state.goals.filter(goal => !goal.completed_at);
  const xp = getXp(xpInputFor(state, profile, path, badges.length, streak, familyMonths));
  return {
    profile, xp: xp.total, rank: getRank(xp.total), levelsCleared: path.filter(level => level.cleared).length, streak, badges: badges.length,
    lessons: state.lessons.length, goals: activeGoals.length, checkins: state.checkins.length,
    metrics: getFreedomMetrics(profile, options), score: getFireScore(profile).score, history: getProgressSummary(state.snapshots),
  };
}

/** What this person shares with their family (amounts are dropped later by privateShare() when they opt out). */
export function shareFromState(state: FinancialState, amounts: boolean, familyMonths = 0): ShareData | null {
  const summary = getGameSummary(state, familyMonths);
  if (!summary) return null;
  const p = summary.profile;
  const realRate = state.plan.expected_return - state.plan.inflation_rate;
  const loggedMonths = state.checkins.filter(c => !c.auto_filled).map(c => c.month_start).sort().reverse().slice(0, 12);
  return {
    amounts, currency: p.currency, age: p.age,
    portfolio: Math.max(0, p.investableAssets ?? p.fire_accessible_assets ?? p.assets),
    netWorth: p.assets - p.liabilities,
    investing: investingPerMonth(p),
    targetExpenses: targetExpenses(p),
    withdrawalRate: p.withdrawal_rate ?? state.plan.withdrawal_rate ?? 3.5,
    realRate,
    fireProgress: Math.round(summary.metrics.fireProgress * 10) / 10,
    yearsToFire: summary.metrics.yearsToFire === null ? null : Math.round(summary.metrics.yearsToFire * 10) / 10,
    score: summary.score, xp: summary.xp, rank: summary.rank.name, streak: summary.streak,
    loggedMonths,
  };
}
