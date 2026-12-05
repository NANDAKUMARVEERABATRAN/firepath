"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { needsClose } from "@/lib/monthClose";
import { driftDismissKey, isDriftDismissed, spendingDrift } from "@/lib/spendingDrift";
import { localApplied } from "@/components/forms/MonthClose";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Flame, Lock, Map as MapIcon, Rocket, Sparkles, Target, Trophy, Wallet } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import Celebration from "@/components/game/Celebration";
import DailyLesson from "@/components/game/DailyLesson";
import DailyStreakCard from "@/components/game/DailyStreakCard";
import MoneyRuleCard from "@/components/game/MoneyRuleCard";
import { ruleById, ruleProgress } from "@/lib/moneyRule";
import XpToast from "@/components/game/XpToast";
import { getLearningStreak, milestoneReached } from "@/lib/learningStreak";
import FireSlider from "@/components/game/FireSlider";
import ProgressHistory from "@/components/game/ProgressHistory";
import StepUpPlan from "@/components/game/StepUpPlan";
import { getProgressSummary, monthStartOf, saveSnapshot } from "@/lib/progress";
import ShareMilestone from "@/components/game/ShareMilestone";
import { getMilestones } from "@/lib/milestones";
import QuickSetup from "@/components/game/QuickSetup";
import BalanceCard from "@/components/home/BalanceCard";
import QuickActions from "@/components/home/QuickActions";
import FreedomPathStrip from "@/components/home/FreedomPathStrip";
import LifePrioritiesPrompt from "@/components/home/LifePrioritiesPrompt";
import MonthPulseCard from "@/components/home/MonthPulseCard";
import { fireChecklist } from "@/lib/fireChecklist";
import PrincipleFocus from "@/components/home/PrincipleFocus";
import { createClient } from "@/lib/supabase/client";
import { xpInputFor, shareFromState } from "@/lib/gameSummary";
import { FAMILY_FIRE_ENABLED, FAMILY_JOIN_KEY, familyMonths, familyStreak, loadHousehold, publishShare, type Household } from "@/lib/household";
import { loadFinancialState, formatMoney, getPortfolioMix, type FinancialState } from "@/lib/financialState";
import { getBadges, getFireScore, getInvestmentStreak, targetExpenses, totalIncome } from "@/lib/fireScore";
import { getCurrentLevel, getFreedomMetrics, getFreedomPath, getMotivation, getRank, getXp, PATH_LEVELS, RANKS, sipForYears } from "@/lib/freedomPath";
import { analyzeGoal, goalCategories, statusLabel } from "@/lib/goals";
import { getLessonOfWeek, lessons as allLessons } from "@/lib/wisdom";
import { pickLesson, principlesInAction, type CoachSignals } from "@/lib/bookCoach";
import { monthsToAutoFill, usualNumbers } from "@/lib/autoFill";
import { investingPerMonth } from "@/lib/extraInvesting";
import MarketCoach from "@/components/game/MarketCoach";
import PushToggle from "@/components/pwa/PushToggle";
import { recapYearFor } from "@/lib/yearRecap";
import { fireStyles, getWhyResult, styleTip } from "@/lib/fireWhy";
import { inFutureMoney } from "@/lib/inflation";
import { daysSince } from "@/lib/spendingCheckup";
import { cutNeededForRate, getNextTier, getSavingsTier, savingsRate } from "@/lib/savingsCoach";

const greeting = () => { const hour = new Date().getHours(); return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"; };
const badgeKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
type OverviewTab = "today" | "progress" | "rewards";
const TABS: { id: OverviewTab; label: string; hint: string }[] = [
  { id: "today", label: "Today", hint: "What to do now" },
  { id: "progress", label: "Progress", hint: "How far you’ve come" },
  { id: "rewards", label: "Rewards", hint: "XP, levels & badges" },
];
const ALERTS_SHOWN = 2;

export default function JourneyPage() {
  const [state, setState] = useState<FinancialState | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [lessonOffset, setLessonOffset] = useState(0);
  const [celebrate, setCelebrate] = useState<{ title: string; detail: string } | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [reload, setReload] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);
  // Overview is split into tabs so Home stays short: Today (do), Progress (see), Rewards (game).
  const [tab, setTab] = useState<OverviewTab>("today");
  const [showAllAlerts, setShowAllAlerts] = useState(false);
  useEffect(() => {
    const pick = () => { const hash = window.location.hash.slice(1); if (TABS.some(t => t.id === hash)) setTab(hash as OverviewTab); else if (hash === "lesson") setTab("today"); };
    pick();
    window.addEventListener("hashchange", pick);
    return () => window.removeEventListener("hashchange", pick);
  }, []);
  const [family, setFamily] = useState<Household | null>(null);
  const [pendingFamilyInvite, setPendingFamilyInvite] = useState(false);
  useEffect(() => { try { setPendingFamilyInvite(Boolean(window.localStorage.getItem(FAMILY_JOIN_KEY))); } catch { /* storage unavailable */ } }, []);
  const familyXpMonths = useMemo(() => (family ? familyMonths(family.members) : 0), [family]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) { setMessage("Supabase is not configured."); setLoading(false); return; }
    let active = true;
    void (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) { if (active) setMessage("signin"); return; }
        const meta = session.user.user_metadata ?? {};
        if (active) { setUserId(session.user.id); setFirstName(String(meta.full_name ?? meta.name ?? "").split(" ")[0]); }
        const [loaded, household] = await Promise.all([loadFinancialState(supabase, session.user.id), FAMILY_FIRE_ENABLED ? loadHousehold(supabase, session.user.id).catch(() => null) : Promise.resolve(null)]);
        if (active) { setState(loaded); setFamily(household); }
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "Could not load your journey.");
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [reload]);

  const game = useMemo(() => {
    if (!state?.scoreProfile) return null;
    const profile = state.scoreProfile;
    const options = { retirementAge: state.plan.retirement_age, expectedReturn: state.plan.expected_return, inflation: state.plan.inflation_rate };
    const path = getFreedomPath(profile, options);
    const current = getCurrentLevel(path);
    const streak = getInvestmentStreak(state.checkins.map(row => ({ month_start: row.month_start, invested: row.invested })));
    const saved = new Set(state.badgeKeys);
    const badges = getBadges(profile, streak).map(badge => ({ ...badge, earned: badge.earned || saved.has(badgeKey(badge.name)) }));
    const activeGoals = state.goals.filter(goal => !goal.completed_at);
    const analyses = state.goals.map(goal => ({ goal, analysis: analyzeGoal(goal) }));
    const goalProgress = activeGoals.length ? analyses.filter(item => !item.goal.completed_at).reduce((sum, item) => sum + item.analysis.progress, 0) / activeGoals.length : 0;
    const xp = getXp(xpInputFor(state, profile, path, badges.filter(badge => badge.earned).length, streak, familyXpMonths));
    const rank = getRank(xp.total);
    const metrics = getFreedomMetrics(profile, options);
    const score = getFireScore(profile);
    const rate = savingsRate(totalIncome(profile), profile.monthly_expenses);
    return { profile, path, current, streak, badges, analyses, xp, rank, metrics, score, rate, motivation: getMotivation(metrics, current, streak), mix: getPortfolioMix(state.accounts) };
  }, [state, familyXpMonths]);

  // Save this month's progress point (once per visit) so the history chart keeps growing.
  const [snapshotSaved, setSnapshotSaved] = useState(false);
  useEffect(() => {
    if (!game || !state || snapshotSaved) return;
    setSnapshotSaved(true);
    const supabase = createClient();
    if (!supabase) return;
    const point = { net_worth: game.score.netWorth, fire_portfolio: Math.max(0, game.profile.investableAssets ?? game.profile.assets), fire_target: game.metrics.fireTarget, fire_progress: game.metrics.fireProgress, fire_score: game.score.score, currency: game.profile.currency };
    void saveSnapshot(supabase, state.userId, point);
    // Family FIRE: refresh what my family sees (amounts only if I chose to share them).
    if (family) {
      const mine = family.members.find(m => m.user_id === state.userId);
      const share = shareFromState(state, mine?.share_amounts !== false, familyXpMonths);
      if (share) void publishShare(supabase, state.userId, family.id, share);
    }
    const month = monthStartOf();
    setState(current => current ? { ...current, snapshots: [...current.snapshots.filter(s => s.month_start !== month), { month_start: month, ...point }] } : current);
  }, [game, state, snapshotSaved, family, familyXpMonths]);

  // Celebrate when the player reaches a new rank (remembered per browser).
  useEffect(() => {
    if (!game) return;
    try {
      const key = `ff-rank-${state?.userId}`;
      const last = Number(window.localStorage.getItem(key) ?? "-1");
      if (last >= 0 && game.rank.index > last) setCelebrate({ title: `Rank up! You’re now a ${game.rank.name}`, detail: `You reached rank ${game.rank.rankNumber} of ${RANKS.length}. Every habit you keep moves you closer to freedom.` });
      window.localStorage.setItem(key, String(game.rank.index));
    } catch { /* storage unavailable */ }
  }, [game, state?.userId]);

  const completedIds = useMemo(() => state?.lessons.map(lesson => lesson.lesson_id) ?? [], [state]);
  // Signals about where this person is weakest right now: they choose today's lesson (the book coach).
  const coachSignals = useMemo<CoachSignals | null>(() => {
    if (!game || !state) return null;
    const p = game.profile, c = state.checkins;
    const avg = (pick: (r: (typeof c)[number]) => number) => { const rest = c.slice(1, 4); return rest.length ? rest.reduce((s, r) => s + pick(r), 0) / rest.length : 0; };
    const change = (latest: number, usual: number) => (usual > 0 && c.length >= 2 ? ((latest - usual) / usual) * 100 : null);
    const snaps = state.snapshots;
    const prevFire = snaps.length >= 2 ? snaps[snaps.length - 2].fire_portfolio : 0;
    const earned = totalIncome(p);
    return {
      savingsRate: game.rate ?? 0,
      investRate: earned > 0 ? ((investingPerMonth(p) + (p.monthly_salary_savings ?? 0)) / earned) * 100 : 0,
      emergencyMonths: game.score.emergencyMonths,
      highInterestDebt: p.highInterestDebt ?? 0,
      protectedCover: Boolean(p.has_health_insurance && (p.health_cover_amount ?? 0) > 0 && (!p.has_dependents || (p.has_term_insurance && (p.term_cover_amount ?? 0) > 0))),
      spendingChange: c.length ? change(c[0].expenses, avg(r => r.expenses)) : null,
      incomeChange: c.length ? change(c[0].income, avg(r => r.income)) : null,
      portfolioChange: prevFire > 0 ? ((snaps[snaps.length - 1].fire_portfolio - prevFire) / prevFire) * 100 : null,
      fireProgress: game.metrics.fireProgress,
      streak: game.streak,
    };
  }, [game, state]);

  const ruleBooks = useMemo(() => ruleById(state?.moneyRule?.id)?.lessonBooks ?? [], [state?.moneyRule?.id]);
  const coachPick = useMemo(() => (coachSignals ? pickLesson(coachSignals, completedIds, new Date(), ruleBooks) : { lesson: getLessonOfWeek(new Date(), completedIds), reason: null }), [coachSignals, completedIds, ruleBooks]);
  const todaysLesson = useMemo(() => {
    const base = coachPick.lesson;
    if (!lessonOffset) return base;
    const index = allLessons.findIndex(lesson => lesson.id === base.id);
    return allLessons[(index + lessonOffset) % allLessons.length];
  }, [coachPick, lessonOffset]);

  // Book ideas put into practice (earned by behaviour).
  const applied = useMemo(() => {
    if (!game || !state || !coachSignals) return null;
    const rates = state.checkins.map(r => { const earned = r.income + r.salary_savings; return earned > 0 ? ((earned - r.expenses) / earned) * 100 : 0; });
    return principlesInAction({ streak: game.streak, savingsRates: rates, emergencyMonths: game.score.emergencyMonths, highInterestDebt: game.profile.highInterestDebt ?? 0, hasInvestments: state.accounts.some(a => a.kind === "asset" && a.category === "investment") || (game.profile.investableAssets ?? 0) > 0, protectedCover: coachSignals.protectedCover, leaksPlugged: Object.keys(state.cutPlan?.items ?? {}).length, definedEnough: Boolean(state.plan.retirement_expenses || state.why.dreamAge) });
  }, [game, state, coachSignals]);

  // Months not logged: fill them with the usual numbers (marked auto-filled) so charts and the report have no holes.
  const [autoFilled, setAutoFilled] = useState<string[]>([]);
  const [autoFillTried, setAutoFillTried] = useState(false);
  useEffect(() => {
    if (!state || autoFillTried) return;
    setAutoFillTried(true);
    const current = monthStartOf();
    const start = `${(state.profileCreated ?? state.checkins.at(-1)?.month_start ?? current).slice(0, 7)}-01`;
    const missing = monthsToAutoFill(state.checkins.map(c => c.month_start), current, start);
    const rows = missing.flatMap(m => { const u = usualNumbers(m, state.checkins, state.usual); return u ? [{ user_id: state.userId, month_start: m, ...u, auto_filled: true, note: "Auto-filled with your usual numbers. Open This month to correct it." }] : []; });
    if (!rows.length) return;
    const supabase = createClient();
    if (!supabase) return;
    void supabase.from("monthly_checkins").upsert(rows, { onConflict: "user_id,month_start", ignoreDuplicates: true }).then(({ error }) => {
      if (error) return; // migration 0032 not run yet: never write unmarked guesses
      setAutoFilled(rows.map(r => r.month_start));
      setReload(value => value + 1);
    });
  }, [state, autoFillTried]);

  // Celebrate a money-rule level-up (remembered per browser), like a rank-up.
  useEffect(() => {
    const rule = ruleById(state?.moneyRule?.id);
    if (!rule || !state) return;
    const p = ruleProgress(rule, state.checkins);
    try {
      const key = `ff-rule-level-${state.userId}-${rule.id}`;
      const seen = window.localStorage.getItem(key);
      if (seen && seen !== p.level.name && p.kept > 0 && p.level.min > 0) setCelebrate({ title: `${p.level.emoji} ${p.level.name}: “${rule.title}”`, detail: `You’ve kept your money rule for ${p.kept} months. That’s how an idea from ${rule.book} becomes a habit.` });
      window.localStorage.setItem(key, p.level.name);
    } catch { /* storage unavailable */ }
  }, [state]);

  // Celebrate a newly applied principle (remembered per browser), like a rank-up.
  useEffect(() => {
    if (!applied || !state) return;
    try {
      const key = `ff-principles-${state.userId}`;
      const seen = new Set(JSON.parse(window.localStorage.getItem(key) ?? "null") ?? applied.filter(p => p.earned).map(p => p.id));
      const fresh = applied.find(p => p.earned && !seen.has(p.id));
      if (fresh) setCelebrate({ title: `Principle in action: “${fresh.title}” 📚`, detail: `You’re living an idea from ${fresh.book}: ${fresh.how.toLowerCase()}. +60 XP` });
      window.localStorage.setItem(key, JSON.stringify(applied.filter(p => p.earned).map(p => p.id)));
    } catch { /* storage unavailable */ }
  }, [applied, state]);

  const answerLesson = useCallback(async (lessonId: string, correct: boolean) => {
    const supabase = createClient();
    if (!supabase || !state) return;
    const already = state.lessons.find(lesson => lesson.lesson_id === lessonId);
    if (already) return;
    const { error } = await supabase.from("lesson_completions").upsert({ user_id: state.userId, lesson_id: lessonId, answered_correctly: correct }, { onConflict: "user_id,lesson_id", ignoreDuplicates: true });
    if (error) { setMessage(`Lesson not saved: ${error.message}. Run the goals & lessons migration in Supabase.`); return; }
    const now = new Date().toISOString();
    const before = getLearningStreak(state.lessons.map(l => l.completed_at));
    const after = getLearningStreak([...state.lessons.map(l => l.completed_at), now]);
    setState(current => current ? { ...current, lessons: [...current.lessons, { lesson_id: lessonId, answered_correctly: correct, completed_at: now }] } : current);
    // Instant reward: XP toast, and a celebration when this week’s lesson reaches a streak milestone.
    const streakBonus = after.best > before.best && after.best <= 52 ? 10 : 0;
    setToast(`+${30 + (correct ? 20 : 0) + streakBonus} XP${!before.doneThisWeek ? ` · 🔥 ${after.current}-week streak` : ""}`);
    const milestone = !before.doneThisWeek ? milestoneReached(after.current) : null;
    if (milestone) setCelebrate({ title: `🔥 ${milestone}-week streak!`, detail: milestone >= 13 ? "Months of learning, week after week. This is how money habits become who you are." : "Small weekly lessons compound, just like your investments. Keep the flame going next week." });
  }, [state]);
  const learningStreak = useMemo(() => getLearningStreak(state?.lessons.map(l => l.completed_at) ?? []), [state?.lessons]);

  const money = (value: number) => formatMoney(value, game?.profile.currency ?? "INR");

  // Annual step-up reminder: in the chosen month, until the user confirms they raised their investment this year.
  const stepUpDue = Boolean(game && state && (state.plan.step_up_percent ?? 0) > 0 && state.plan.step_up_month === new Date().getMonth() + 1 && state.plan.step_up_done_year !== new Date().getFullYear() && game.profile.monthly_investment > 0);
  const stepUpTarget = game && state ? Math.round(game.profile.monthly_investment * (1 + (state.plan.step_up_percent ?? 0) / 100) / 100) * 100 : 0;
  async function confirmStepUp() {
    const supabase = createClient();
    if (!supabase || !state) return;
    const year = new Date().getFullYear();
    await Promise.all([
      supabase.from("fire_plans").update({ step_up_done_year: year, updated_at: new Date().toISOString() }).eq("user_id", state.userId),
      supabase.from("financial_profiles").update({ monthly_investment: stepUpTarget, updated_at: new Date().toISOString() }).eq("user_id", state.userId),
    ]);
    setCelebrate({ title: "Stepped up! 🚀", detail: `You now invest ${money(stepUpTarget)} a month. Your freedom date just moved closer — see it below.` });
    setLoading(true); setReload(value => value + 1);
  }

  // Spending drift: the FIRE number uses Profile's usual spending; offer the logged 3-month average when it has moved.
  const drift = useMemo(() => state ? spendingDrift({ checkins: state.checkins, usual: state.usual?.expenses ?? 0, withdrawalRate: state.plan.withdrawal_rate, retirementExpenses: state.plan.retirement_expenses }) : null, [state]);
  const [driftHidden, setDriftHidden] = useState(false);
  useEffect(() => { if (drift && state) setDriftHidden(isDriftDismissed(window.localStorage.getItem(driftDismissKey(state.userId)), drift)); }, [drift, state]);
  function keepUsualSpending() {
    if (!drift || !state) return;
    window.localStorage.setItem(driftDismissKey(state.userId), drift.months[0]);
    setDriftHidden(true);
  }
  async function applyLoggedSpending() {
    const supabase = createClient();
    if (!supabase || !state || !drift) return;
    const { error } = await supabase.from("financial_profiles").update({ monthly_expenses: drift.average, updated_at: new Date().toISOString() }).eq("user_id", state.userId);
    if (error) { setMessage(`Could not update your usual spending: ${error.message}`); return; }
    setCelebrate({ title: "Usual spending updated ✓", detail: `Your FIRE number is now ${money(drift.newFire)}, based on what you really spent.` });
    setLoading(true); setReload(value => value + 1);
  }

  // Monthly habit loop: what's done this month, and whether the investing streak needs saving.
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const monthName = now.toLocaleDateString("en-IN", { month: "long" });
  const loggedThisMonth = Boolean(state?.checkins.some(row => row.month_start === thisMonth));
  // Monthly reminder: balances change every month (markets, SIPs), so ask for an update once a month.
  const portfolioUpdated = Boolean(state?.accounts.some(a => a.kind === "asset" && (a.updated_at ?? "") >= thisMonth));
  const streakAtRisk = Boolean(game && game.streak > 0 && !loggedThisMonth && new Date().getDate() >= 22); // only when the month is nearly over
  const lessonThisWeek = learningStreak.doneThisWeek;
  // The monthly FIRE checklist: the plan's steps in the order money moves, ticked from real numbers.
  const checklist = (() => {
    if (!game || !state) return [];
    const prevStart = (() => { const d = new Date(now.getFullYear(), now.getMonth() - 1, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; })();
    const prev = state.checkins.find(c => c.month_start === prevStart && !c.auto_filled) ?? null;
    const row = state.checkins.find(c => c.month_start === thisMonth) ?? null;
    return fireChecklist({
      monthName, lastMonthName: prev ? new Date(`${prevStart}T12:00:00`).toLocaleDateString("en-IN", { month: "long" }) : null,
      checkin: row, loanEmis: state.accounts.filter(a => a.kind === "liability").reduce((sum, a) => sum + (a.monthly_payment || 0), 0),
      plannedInvesting: (game.profile.monthly_investment ?? 0) + (game.profile.monthly_salary_savings ?? 0),
      goalsMonthly: state.goals.filter(g => !g.completed_at).reduce((sum, g) => sum + (g.monthly_contribution || 0), 0),
      emergencyMonths: game.score.emergencyMonths, monthlySpending: targetExpenses(game.profile),
      lastMonthClosed: prev ? !needsClose({ ...prev, portfolio_applied: prev.portfolio_applied ?? localApplied(state.userId, prev.month_start) }) : true,
      lessonThisWeek, dayOfMonth: now.getDate(),
    }, money);
  })();

  return <><Header /><main className="journey-page container">
    {celebrate && <Celebration title={celebrate.title} detail={celebrate.detail} onClose={() => setCelebrate(null)} />}
    {toast && <XpToast text={toast} onDone={hideToast} />}
    {loading ? <p className="profile-status">Loading your journey…</p> : message === "signin" ? (
      <section className="journey-welcome">
        <p className="eyebrow"><Rocket size={14} /> YOUR FIRE GAME</p>
        <h1>Turn financial freedom into a game you can win.</h1>
        <p>Clear 11 levels from “money map” to “financially independent” and Fat FIRE. Earn XP for every check-in, lesson and goal. Learn one idea a week from the world’s best money books.</p>
        <Link href="/#fire-calculator" className="button button-primary">Sign in with Google to start</Link>
      </section>
    ) : !game && userId && state && !state.profile ? (
      <QuickSetup userId={userId} name={firstName} onDone={() => { setLoading(true); setReload(value => value + 1); setCelebrate({ title: "Your journey has begun! 🚀", detail: "Level 1 cleared: you drew your money map. Your first quest and today’s book lesson are waiting." }); }} />
    ) : !game ? (
      <section className="journey-welcome">
        <p className="eyebrow"><MapIcon size={14} /> LEVEL 1 STARTS HERE</p>
        <h1>Draw your money map to unlock the game.</h1>
        <p>{message || "Add your age, income, expenses and savings. It takes about five minutes, and every number unlocks your score, levels, and freedom date."}</p>
        <Link href="/profile" className="button button-primary">Create my profile <ArrowRight size={16} /></Link>
      </section>
    ) : <>
      {state?.warnings.map(warning => <p key={warning} className="account-source-note">{warning}</p>)}
      {message && message !== "signin" && <p className="profile-status" role="status">{message}</p>}

      <div className="journey-greeting"><h1>{greeting()}{firstName ? `, ${firstName}` : ""} 👋</h1><p>{game.current ? <>Today’s focus: <b>{game.current.title}</b></> : "Fat FIRE reached. Keep it that way."}</p></div>

      {/* 1. Balance card + quick actions, like a banking app's home. */}
      <BalanceCard netWorth={game.score.netWorth} firePortfolio={Math.max(0, game.profile.investableAssets ?? game.profile.assets)} fireTarget={game.metrics.fireTarget} fireProgress={game.metrics.fireProgress} fireAge={game.metrics.fireAge} yearsToFire={game.metrics.yearsToFire} streak={game.streak} rankName={game.rank.name} rankNumber={game.rank.rankNumber} xp={game.xp.total} money={money} onRankClick={() => setTab("rewards")} />
      {/* The three pillars, in order: FIRE (above) → this month’s budget → the book principle being practised. */}
      {(() => {
        // This month once it's logged; until then last month's budget, with a nudge to log this one.
        const row = state?.checkins.find(c => c.month_start === thisMonth && c.income > 0) ?? null;
        const last = row ? null : state?.checkins.find(c => c.month_start < thisMonth && c.income > 0) ?? null;
        const shown = row ?? last;
        const shownName = last ? new Date(`${last.month_start}T12:00:00`).toLocaleDateString("en-IN", { month: "long" }) : monthName;
        return <MonthPulseCard row={shown} monthName={shownName} autoFilled={shown?.auto_filled} logMonthName={last ? monthName : undefined} money={money} />;
      })()}
      {applied && <PrincipleFocus applied={applied} onSeeAll={() => { setTab("rewards"); window.history.replaceState(null, "", "#rewards"); window.setTimeout(() => document.querySelector(".principles-card")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120); }} />}
      <section className="month-checklist home-checklist" id="checklist">
        <div className="month-checklist-head"><h2>Your monthly FIRE checklist</h2><span>{checklist.filter(item => item.done).length}/{checklist.length} done</span></div>
        <div className="month-checklist-items">{checklist.map(item => <Link key={item.label} href={item.href} className={item.done ? "done" : ""}><span className="check-dot">{item.done ? <CheckCircle2 size={18} /> : null}</span><div><strong>{item.label}</strong><small>{item.detail}</small><em className="check-why">{item.reward}</em></div></Link>)}</div>
      </section>
      {userId && <LifePrioritiesPrompt userId={userId} />}
      <FreedomPathStrip path={game.path} current={game.current} onSeeAll={() => { setTab("rewards"); window.history.replaceState(null, "", "#rewards"); window.setTimeout(() => document.querySelector(".path-section")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120); }} />
      <QuickActions />

      {/* 2. Needs your attention: every reminder in one box, most urgent first. */}
      {(() => {
        const alerts: { key: string; node: React.ReactNode }[] = [];
        if (streakAtRisk) alerts.push({ key: "streak", node: <Link href="/month" className="streak-alert"><Flame size={20} /><div><strong>Your {game.streak}-month streak is at risk!</strong><span>Log {monthName} to keep it alive — it takes 30 seconds. +60 XP</span></div><ArrowRight size={18} /></Link> });
        const pending = autoFilled.length ? autoFilled : (state?.checkins ?? []).filter(c => c.auto_filled).map(c => c.month_start).slice(0, 3);
        if (pending.length) {
          const names = pending.map(m => new Date(`${m}T12:00:00`).toLocaleDateString("en-IN", { month: "long" }));
          alerts.push({ key: "autofill", node: <a href={`/month?month=${pending[0]}`} className="saver-strip tone-warn autofill-strip"><span className="saver-strip-emoji">📝</span><div><small>NOT LOGGED, SO WE FILLED IT IN</small><strong>{names.join(" & ")}: your usual numbers were used</strong><span>Check {pending.length > 1 ? "them" : "it"} and save. Confirmed months earn +60 XP and make your savings rate and report accurate.</span></div><ArrowRight size={18} /></a> });
        }
        // Close the month: a FINISHED month whose EPF / NPS / investing hasn't been added to the portfolio yet.
        // The running month is never asked about: its salary (and EPF/NPS) usually lands at month-end.
        const toClose = (state?.checkins ?? []).filter(c => c.month_start < thisMonth).slice(0, 2).find(c => needsClose({ ...c, portfolio_applied: c.portfolio_applied ?? (state ? localApplied(state.userId, c.month_start) : null) }));
        if (toClose) {
          const name = new Date(`${toClose.month_start}T12:00:00`).toLocaleDateString("en-IN", { month: "long" });
          const parts = [toClose.salary_pf > 0 ? "EPF" : "", toClose.salary_pension > 0 ? "NPS" : "", toClose.invested + toClose.extra_invested > 0 ? "SIPs" : ""].filter(Boolean);
          alerts.push({ key: "close", node: <Link href={`/month?month=${toClose.month_start}#close`} className="saver-strip tone-ok"><span className="saver-strip-emoji">📥</span><div><small>CLOSE {name.toUpperCase()} · MONTH ENDED</small><strong>Add {name}’s {parts.join(", ")} to your balances</strong><span>{money(toClose.salary_pf + toClose.salary_pension + toClose.invested + toClose.extra_invested)} went into savings in {name}. One tap adds it to your portfolio, so net worth and FIRE progress stay true.</span></div><ArrowRight size={18} /></Link> });
        }
        if (drift && !driftHidden) alerts.push({ key: "drift", node: <div className="stepup-alert drift-alert"><span>{drift.direction === "up" ? "🧾" : "🎉"}</span><div><strong>Your last {drift.months.length} months average {money(drift.average)}, update your usual spending?</strong><small>Profile says {money(drift.usual)} a month (spending only, not investing or loan EMIs). Your FIRE number would {drift.direction === "up" ? "rise" : "drop"} from {money(drift.currentFire)} to {money(drift.newFire)}.</small></div><div className="new-month-actions"><button type="button" className="button button-primary" onClick={() => void applyLoggedSpending()}>Update to {money(drift.average)}</button><button type="button" className="button button-secondary" onClick={keepUsualSpending}>Keep {money(drift.usual)}</button></div></div> });
        if (stepUpDue && state) alerts.push({ key: "stepup", node: <div className="stepup-alert"><span>📈</span><div><strong>It’s step-up month!</strong><small>Raise your monthly investment from {money(game.profile.monthly_investment)} to {money(stepUpTarget)} (+{state.plan.step_up_percent}%). Then tap Done.</small></div><button type="button" className="button button-primary" onClick={() => void confirmStepUp()}>Done ✓</button></div> });
        if (!streakAtRisk && now.getDate() <= 10 && !portfolioUpdated) alerts.push({ key: "newmonth", node: <div className="new-month-alert"><span>🗓️</span><div><strong>New month, quick update</strong><small>{!loggedThisMonth && !portfolioUpdated ? `Log ${monthName}’s money and update your portfolio balances. Together it takes about 2 minutes.` : !loggedThisMonth ? `Log ${monthName}’s money to keep your progress true.` : "Update your portfolio balances so net worth and FIRE progress stay true."}</small></div><div className="new-month-actions">{!loggedThisMonth && <Link href="/month" className="button button-primary">Log month</Link>}{!portfolioUpdated && <Link href="/accounts" className="button button-secondary">Update portfolio</Link>}</div></div> });
        if ((game.profile.highInterestDebt ?? 0) > 0) alerts.push({ key: "debt", node: <Link href="/debt" className="saver-strip tone-warn"><span className="saver-strip-emoji">💳</span><div><small>EXPENSIVE DEBT · {money(game.profile.highInterestDebt ?? 0)}</small><strong>See which loan to close first</strong><span>Your debt-free plan shows the date you’ll be free, and how much sooner FIRE comes.</span></div><ArrowRight size={18} /></Link> });
        // Quarterly nudge: EPF/NPS/PPF grow every month, so ask for the real passbook balance every 3 months.
        const stale = (state?.accounts ?? []).filter(a => a.kind === "asset" && a.fire_treatment === "later" && (daysSince(a.updated_at) ?? 0) > 90);
        if (stale.length) {
          const months = Math.floor(Math.max(...stale.map(a => daysSince(a.updated_at) ?? 0)) / 30);
          alerts.push({ key: "quarterly", node: <Link href="/accounts" className="saver-strip tone-warn later-reminder"><span className="saver-strip-emoji">🏛️</span><div><small>QUARTERLY CHECK</small><strong>Update {stale.map(a => a.name).slice(0, 3).join(", ")}{stale.length > 3 ? "…" : ""}</strong><span>Last updated {months} months ago. Salary contributions and interest add up, so check your EPF passbook / NPS statement and enter the new balance.</span></div><ArrowRight size={18} /></Link> });
        }
        if (now.getDate() <= 7 && state && state.snapshots.length > 0) alerts.push({ key: "report", node: <Link href="/report" className="report-alert"><span>📬</span><div><strong>Your monthly FIRE report is ready</strong><small>See what changed, how your habits did, and 3 things to focus on next.</small></div><ArrowRight size={18} /></Link> });
        if (recapYearFor().season) alerts.push({ key: "recap", node: <Link href="/recap" className="saver-strip recap-strip"><span className="saver-strip-emoji">🎉</span><div><small>YEAR IN REVIEW</small><strong>Your {recapYearFor().year} FIRE recap is ready</strong><span>How much you invested, your best month and how far you moved towards freedom.</span></div><ArrowRight size={18} /></Link> });
        // Market-fall coach: equity share of the FIRE portfolio from itemised funds/stocks (else a typical 70%). Shows itself only in a fall.
        const fireItems = (state?.accounts ?? []).filter(a => a.kind === "asset" && a.fire_treatment === "available" && !a.goal_id);
        const fireTotal = fireItems.reduce((s, a) => s + a.current_value, 0);
        const equity = fireItems.filter(a => a.investment_type === "mutual_fund" || a.investment_type === "stocks").reduce((s, a) => s + a.current_value, 0);
        const shown = showAllAlerts ? alerts : alerts.slice(0, ALERTS_SHOWN);
        return <section className="ov-attention" aria-label="Needs your attention">
          {alerts.length > 0 && <div className="ov-attention-head"><h2>Needs your attention</h2><span>{alerts.length}</span></div>}
          <MarketCoach accessible={Math.max(0, game.profile.investableAssets ?? game.profile.assets)} equityShare={fireTotal > 0 ? equity / fireTotal : 0.7} monthlyInvestment={investingPerMonth(game.profile)} target={game.metrics.fireTarget} realReturn={(state?.plan.expected_return ?? 10) - (state?.plan.inflation_rate ?? 6)} />
          {shown.map(a => <div key={a.key} className="ov-alert">{a.node}</div>)}
          {alerts.length > ALERTS_SHOWN && <button type="button" className="ov-more" aria-expanded={showAllAlerts} onClick={() => setShowAllAlerts(v => !v)}>{showAllAlerts ? "Show less" : `Show ${alerts.length - ALERTS_SHOWN} more`}</button>}
          {alerts.length < ALERTS_SHOWN && <PushToggle variant="card" />}{/* reminders offer only when the box isn’t already busy */}
        </section>;
      })()}

      {/* 3. Tabs: Today (do) · Progress (see) · Rewards (game). */}
      <div className="ov-tabs" role="tablist" aria-label="Overview sections">
        {TABS.map(t => <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`panel-${t.id}`} className={tab === t.id ? "on" : ""} onClick={() => { setTab(t.id); window.history.replaceState(null, "", t.id === "today" ? window.location.pathname : `#${t.id}`); }}><strong>{t.label}</strong><small>{t.hint}</small></button>)}
      </div>

      {tab === "today" && <div role="tabpanel" id="panel-today" aria-labelledby="tab-today" className="ov-panel">
        <section className="journey-grid">
          <div>
            {game.current ? <article className="quest-card">
              <p className="eyebrow"><Target size={14} /> YOUR CURRENT QUEST · LEVEL {game.current.level}</p>
              <h2>{game.current.title}</h2>
              <p>{game.current.why}</p>
              <div className="score-track"><span style={{ width: `${game.current.progress * 100}%` }} /></div>
              <small className="quest-progress">{game.current.progressLabel}</small>
              <div className="quest-do"><strong>How to clear it</strong><span>{game.current.howToClear}</span></div>
              <Link href={game.current.href} className="button button-primary">Take action <ArrowRight size={16} /></Link>
              <small className="quest-reward">Reward: +250 XP · Inspired by {game.current.book}</small>
            </article> : <article className="quest-card done"><h2>🥂 All {PATH_LEVELS} levels cleared: Fat FIRE!</h2><p>You’ve reached financial independence with room to spare. Keep checking in yearly to stay there.</p></article>}
          </div>
          <div>
            <DailyStreakCard streak={learningStreak} />
            <span id="lesson" className="anchor" />
            <DailyLesson key={todaysLesson.id} lesson={todaysLesson} completed={completedIds.includes(todaysLesson.id)} onAnswer={answerLesson} onNext={() => setLessonOffset(offset => offset + 1)} reason={lessonOffset ? null : coachPick.reason} />
            <p className="lesson-count">{completedIds.length} of {allLessons.length} lessons completed · <Link href="/learn">See all principles</Link></p>
            {state && <MoneyRuleCard userId={state.userId} ruleId={state.moneyRule?.id ?? null} checkins={state.checkins} savingsRate={game.rate} investing={(game.profile.monthly_investment ?? 0) > 0}
              onChange={id => { setState(current => current ? { ...current, moneyRule: { id, since: new Date().toLocaleDateString("en-CA"), synced: true } } : current); setToast("📜 Money rule set · +30 XP for every month you keep it"); }} />}
          </div>
        </section>
      </div>}

      {tab === "progress" && <div role="tabpanel" id="panel-progress" aria-labelledby="tab-progress" className="ov-panel">
        {!streakAtRisk && <section className="motivation-banner">
          <h2>{game.motivation.headline}</h2>
          <p>{game.motivation.body}</p>
        </section>}

        <section className="freedom-metrics">
          <article><span>Freedom you already own</span><strong>{game.metrics.freedomMonths >= 24 ? `${(game.metrics.freedomMonths / 12).toFixed(1)} yrs` : `${game.metrics.freedomMonths.toFixed(1)} months`}</strong><small>{game.metrics.freedomMonths >= 24 ? `${Math.floor(game.metrics.freedomMonths)} months of today’s spending, covered by your FIRE-accessible money` : "Your FIRE-accessible money ÷ monthly expenses"}</small></article>
          <article><span>FIRE progress</span><strong>{game.metrics.fireProgress.toFixed(1)}%</strong><small>of your {money(game.metrics.fireTarget)} FIRE number (today’s money){(() => { const atAge = game.metrics.fireAge ?? state?.plan.retirement_age ?? null; const years = atAge && game.profile.age ? atAge - game.profile.age : 0; return years > 0 ? ` ≈ ${money(inFutureMoney(game.metrics.fireTarget, state?.plan.inflation_rate ?? 6, years))} by age ${atAge}` : ""; })()}{state?.plan.retirement_expenses ? " · based on your retirement spending" : ""}</small><div className="score-track"><span style={{ width: `${game.metrics.fireProgress}%` }} /></div></article>
          <article><span>Estimated freedom</span><strong>{game.metrics.yearsToFire === null ? "60+ yrs" : game.metrics.yearsToFire === 0 ? "Now!" : `${game.metrics.yearsToFire.toFixed(1)} yrs`}</strong><small>{game.metrics.fireAge ? `Around age ${game.metrics.fireAge} at today’s pace` : "Increase monthly investing to set a date"}</small></article>
          <article className="boost"><span>Your power move</span><strong>+{money(game.metrics.boostAmount)}/mo</strong><small>{game.metrics.yearsSavedByBoost !== null && game.metrics.yearsSavedByBoost > 0 ? `could bring freedom ~${game.metrics.yearsSavedByBoost.toFixed(1)} years sooner` : "invested monthly could start your FIRE clock"}</small></article>
        </section>
        <p className="journey-note tm-basis">🎯 Your FIRE number = {money(targetExpenses(game.profile))}/month {state?.plan.retirement_expenses ? "(your planned retirement spending)" : "(your usual spending, from your profile)"} × 12 ÷ {state?.plan.withdrawal_rate}% = <b>{money(game.metrics.fireTarget)}</b> in today’s money. <Link href="/plan">Change it in your FIRE plan</Link> or update your spending in <Link href="/profile">Profile</Link>. Loan EMIs aren’t included: loans end, your life costs don’t.</p>
        <p className="journey-note">Estimates use a {state?.plan.expected_return}% return and {state?.plan.inflation_rate}% inflation (real growth {((state?.plan.expected_return ?? 10) - (state?.plan.inflation_rate ?? 6)).toFixed(1)}%) in today’s money. Change them in your <Link href="/plan">FIRE plan</Link>. Illustrative only — not a guarantee or investment advice.</p>

        {state && <ProgressHistory snapshots={state.snapshots} />}

        {game.rate !== null && (() => {
          const tier = getSavingsTier(game.rate);
          const next = getNextTier(game.rate);
          const needed = next ? cutNeededForRate(totalIncome(game.profile), game.profile.monthly_expenses, next.min) : 0;
          return <Link href="/save-more" className={`saver-strip tone-${tier.tone}`}>
            <span className="saver-strip-emoji">{tier.emoji}</span>
            <div><small>SAVER LEVEL · {game.rate.toFixed(0)}% SAVED</small><strong>{tier.name}</strong><span>{next ? (tier.tone === "danger" ? `Find ${money(needed)}/month to reach ${next.emoji} ${next.name}. Tap to hunt spending leaks.` : `Next: ${next.emoji} ${next.name} at ${next.min}% — ${money(needed)}/month away.`) : "Top saver level! Keep it up."}</span></div>
            <ArrowRight size={18} />
          </Link>;
        })()}
        {state && state.checkins.length >= 2 && <Link href="/trends" className="saver-strip tone-ok trends-link"><span className="saver-strip-emoji">📊</span><div><small>MONEY TRENDS</small><strong>See where your money went, month after month</strong><span>Savings rate, spending vs investing, and your best months.</span></div></Link>}

        {FAMILY_FIRE_ENABLED && state && (() => {
          // Family FIRE strip: streak + who still has to log this month, or an invite to plan together.
          if (!family || family.members.length < 2) return <Link href="/family" className="saver-strip tone-ok family-strip"><span className="saver-strip-emoji">👨‍👩‍👧</span><div><small>FAMILY FIRE</small><strong>{family ? "Invite your partner to your family plan" : pendingFamilyInvite ? "You’ve been invited to a family plan: join now" : "Plan freedom for your family, together"}</strong><span>One family freedom number and date, a shared monthly streak, and +50 XP for every month you all log.</span></div></Link>;
          const month = monthStartOf();
          const loggedMe = state.checkins.some(c => c.month_start === month && !c.auto_filled);
          const waiting = family.members.filter(m => (m.user_id === state.userId ? !loggedMe : !(m.data?.loggedMonths ?? []).includes(month))).map(m => (m.user_id === state.userId ? "you" : m.display_name || "a member"));
          const streak = familyStreak(family.members.map(m => (m.user_id === state.userId && m.data ? { data: { ...m.data, loggedMonths: loggedMe ? [month, ...m.data.loggedMonths] : m.data.loggedMonths } } : m)));
          return <Link href="/family" className={`saver-strip family-strip ${waiting.length ? "tone-warn" : "tone-ok"}`}><span className="saver-strip-emoji">{streak >= 3 ? "🔥" : "👨‍👩‍👧"}</span><div><small>FAMILY FIRE{streak ? ` · ${streak}-MONTH FAMILY STREAK` : ""}</small><strong>{waiting.length ? `Waiting on ${waiting.join(" & ")} to log this month` : "Everyone logged this month 🎉"}</strong><span>See your family’s freedom number and date together.</span></div></Link>;
        })()}

        {state && <StepUpPlan userId={state.userId} age={game.profile.age} accessible={Math.max(0, game.profile.investableAssets ?? game.profile.assets)} monthlyInvestment={investingPerMonth(game.profile)} target={game.metrics.fireTarget} plan={state.plan} money={money} onSaved={(percent, month) => setState(current => current ? { ...current, plan: { ...current.plan, step_up_percent: percent, step_up_month: month } } : current)} />}
        <FireSlider age={game.profile.age} accessible={Math.max(0, game.profile.investableAssets ?? game.profile.assets)} monthlyInvestment={investingPerMonth(game.profile)} target={game.metrics.fireTarget} realReturn={(state?.plan.expected_return ?? 10) - (state?.plan.inflation_rate ?? 6)} currency={game.profile.currency} />

        <section className="ov-pair">
          <section className="side-card">
            <div className="side-card-head"><h3><Target size={16} /> Your goals</h3><Link href="/goals" className="text-link">Manage →</Link></div>
            {game.analyses.length ? game.analyses.filter(item => !item.goal.completed_at).slice(0, 4).map(({ goal, analysis }) => <div className="mini-goal" key={goal.id}>
              <div><span>{goalCategories.find(category => category.id === goal.category)?.emoji} {goal.name}</span><em className={`goal-status ${analysis.status}`}>{statusLabel[analysis.status]}</em></div>
              <div className="score-track"><span style={{ width: `${analysis.progress}%` }} /></div>
              <small>{money(goal.saved_amount)} of {money(analysis.futureTarget)} · {analysis.monthsLeft} months left</small>
            </div>) : <p className="side-empty">Home, wedding, education, travel — set a goal and earn +50 XP.</p>}
            {game.analyses.length > 0 && game.analyses.every(item => item.goal.completed_at) && <p className="side-empty">All goals achieved! Set your next one.</p>}
          </section>
          <section className="side-card">
            <div className="side-card-head"><h3><Wallet size={16} /> Portfolio mix</h3><Link href="/accounts" className="text-link">Update →</Link></div>
            {game.mix.length ? <>
              <div className="mix-bar">{game.mix.map((item, index) => <span key={item.label} className={`mix-${index % 8}`} style={{ width: `${item.share * 100}%` }} title={`${item.label}: ${(item.share * 100).toFixed(0)}%`} />)}</div>
              <ul className="mix-list">{game.mix.map((item, index) => <li key={item.label}><i className={`mix-${index % 8}`} />{item.label}<b>{(item.share * 100).toFixed(0)}%</b><span>{money(item.value)}</span></li>)}</ul>
            </> : <p className="side-empty">Add your mutual funds, stocks, FDs, PPF, EPF and gold to see your mix.</p>}
          </section>
        </section>

        {(() => {
          const why = state?.why;
          if (!why?.reasons.length) return <a href="/profile?start=why" className="why-card why-empty"><span className="why-emoji">🌅</span><div><p className="eyebrow">NEW · +100 XP</p><h2>Why do you want financial freedom?</h2><p>3 quick questions to find your FIRE style and purpose score.</p></div></a>;
          const result = getWhyResult(why.reasons, why.note, why.dreamAge);
          const style = fireStyles[result.style];
          const yearsLeft = why.dreamAge && game.profile.age ? why.dreamAge - game.profile.age : null;
          const realReturn = (state?.plan.expected_return ?? 10) - (state?.plan.inflation_rate ?? 6);
          const needed = yearsLeft !== null ? sipForYears(Math.max(0, game.profile.investableAssets ?? game.profile.assets), game.metrics.fireTarget, realReturn, yearsLeft) : null;
          const onTrack = game.metrics.fireAge !== null && why.dreamAge !== null && game.metrics.fireAge <= why.dreamAge;
          return <section className="why-card">
            <span className="why-emoji">{style.emoji}</span>
            <div>
              <p className="eyebrow">YOUR WHY · {style.name.toUpperCase()} · PURPOSE {result.purposeScore}/100</p>
              <h2>{why.note ? `“${why.note}”` : result.reasons.map(reason => reason.label).slice(0, 2).join(" · ")}</h2>
              <p>{why.dreamAge ? (onTrack ? `✅ You’re on track to be free by your dream age of ${why.dreamAge}.` : needed !== null ? `🎯 Dream age ${why.dreamAge}: invest about ${money(needed)}/month (now ${money(investingPerMonth(game.profile))}) to get there.` : `🎯 Dream age ${why.dreamAge} is a stretch — Lean or Barista FIRE could bring it within reach.`) : styleTip(result.style, game.profile.currency)}</p>
            </div>
            <Link href="/profile" className="text-link">Edit</Link>
          </section>;
        })()}
      </div>}

      {tab === "rewards" && <div role="tabpanel" id="panel-rewards" aria-labelledby="tab-rewards" className="ov-panel">
        <section className="journey-hero">
          <div className="rank-medal" aria-hidden="true"><Trophy size={30} /><b>{game.rank.rankNumber}</b></div>
          <div className="rank-copy">
            <p className="result-kicker" title="Your player rank grows with XP: check-ins, lessons, streaks, goals and levels.">PLAYER RANK {game.rank.rankNumber} OF {RANKS.length} · EARNED WITH XP</p>
            <h1>{game.rank.name}</h1>
            <div className="xp-bar" role="progressbar" aria-valuenow={Math.round(game.rank.progress * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${game.rank.progress * 100}%` }} /></div>
            <p className="xp-line"><b>{game.xp.total.toLocaleString("en-IN")} XP</b>{game.rank.next ? <> · {game.rank.xpToNext.toLocaleString("en-IN")} XP to <b>{game.rank.next}</b></> : " · Max rank reached"}</p>
          </div>
          <div className="hero-stats">
            <div><Flame size={18} /><strong>{game.streak}</strong><span>month investing streak</span></div>
            <div><Sparkles size={18} /><strong>{game.score.score}</strong><span>FIRE score /100</span></div>
            <div><Trophy size={18} /><strong>{game.path.filter(level => level.cleared).length}/{PATH_LEVELS}</strong><span>money levels cleared</span></div>
          </div>
        </section>

        <section className="journey-grid">
          <div>
            <section className="path-section">
              <div className="section-heading"><p className="eyebrow"><MapIcon size={14} /> THE FREEDOM PATH</p><h2>{PATH_LEVELS} levels to financial independence and beyond.</h2><p>Money milestones, cleared by your real finances. Follow them in order: each one makes the next one safer. (Your player rank is separate: it grows with XP from your habits.)</p></div>
              <ol className="path-list">{game.path.map(level => {
                const isCurrent = game.current?.id === level.id;
                return <li key={level.id} className={`path-level${level.cleared ? " cleared" : ""}${isCurrent ? " current" : ""}`}>
                  <span className="path-node">{level.cleared ? <CheckCircle2 size={18} /> : isCurrent ? level.level : <Lock size={14} />}</span>
                  <div>
                    <strong>Level {level.level} · {level.title}</strong>
                    <small>{level.progressLabel}</small>
                    {!level.cleared && <div className="score-track"><span style={{ width: `${level.progress * 100}%` }} /></div>}
                  </div>
                  <Link href={level.href} className="text-link">{level.cleared ? "Review" : "Go"} →</Link>
                </li>;
              })}</ol>
            </section>
          </div>
          <div>
            <ShareMilestone milestones={getMilestones({ fireProgress: game.metrics.fireProgress, rankName: game.rank.name, rankNumber: game.rank.rankNumber, streak: game.streak, levelsCleared: game.path.filter(level => level.cleared).length, freedomMonths: game.metrics.freedomMonths, lessons: state?.lessons.length ?? 0, progressGain: state ? getProgressSummary(state.snapshots).progressGain : 0 })} />

            <section className="side-card">
              <div className="side-card-head"><h3><Trophy size={16} /> Badges</h3><Link href="/dashboard" className="text-link">All →</Link></div>
              <div className="mini-badges">{game.badges.map(badge => <span key={badge.name} className={badge.earned ? "earned" : ""} title={badge.description}>{badge.earned ? "🏅" : "🔒"} {badge.name}</span>)}</div>
            </section>

            {applied && <section className="side-card principles-card">
              <div className="side-card-head"><h3><BookOpen size={16} /> Principles in action</h3><span className="principles-count">{applied.filter(p => p.earned).length}/{applied.length}</span></div>
              <p className="side-empty principles-intro">Book ideas you’ve put into practice, earned by what you do, not by reading. +60 XP each.</p>
              {applied.filter(p => p.earned).map(p => <div key={p.id} className="principle-done"><span>✓</span><div><strong>{p.title}</strong><small>{p.book}</small></div></div>)}
              {applied.filter(p => !p.earned).sort((a, b) => b.progress - a.progress).slice(0, 3).map(p => <div key={p.id} className="principle-next"><div><strong>{p.title}</strong><small>{p.how} · {p.book}</small></div><div className="score-track"><span style={{ width: `${p.progress * 100}%` }} /></div><small className="principle-progress">{p.progressLabel}</small></div>)}
            </section>}

            <section className="side-card">
              <div className="side-card-head"><h3><Sparkles size={16} /> How you earned XP</h3></div>
              <ul className="xp-list">{game.xp.breakdown.map(item => <li key={item.label}><span>{item.label}</span><b>{item.xp.toLocaleString("en-IN")}</b></li>)}</ul>
              <p className="side-empty">Fastest XP: monthly check-ins (+60), lessons (+50), clearing levels (+250), achieving goals (+400).</p>
            </section>
          </div>
        </section>
      </div>}
    </>}
  </main><Footer /></>;
}
