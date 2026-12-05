/**
 * The monthly FIRE checklist on Home: the steps that keep someone on plan, in the order money moves
 * (EMIs → invest first → spend what's left → log → close last month), plus the safety buffer and the weekly lesson.
 * Each step is ticked from the person's own numbers, not by tapping a box. Pure, so it's testable.
 */
export type ChecklistItem = { id: string; label: string; detail: string; href: string; done: boolean; reward: string };

export type ChecklistInput = {
  monthName: string;            // e.g. "December"
  lastMonthName: string | null; // e.g. "November", null when there's nothing to close
  checkin: { income: number; debt_paid: number; invested: number; extra_invested?: number; salary_savings?: number; expenses: number } | null;
  loanEmis: number;             // EMIs due each month from the person's loans
  plannedInvesting: number;     // monthly investing in the plan (bank + salary EPF/NPS)
  goalsMonthly: number;         // of that, set aside for side goals
  emergencyMonths: number;
  monthlySpending: number;
  lastMonthClosed: boolean;     // last month's EPF/NPS/SIPs added to balances
  lessonThisWeek: boolean;
  dayOfMonth: number;
};

type Money = (v: number) => string;

export function fireChecklist(i: ChecklistInput, money: Money): ChecklistItem[] {
  const c = i.checkin;
  const invested = c ? Math.max(0, c.invested) + Math.max(0, c.extra_invested ?? 0) + Math.max(0, c.salary_savings ?? 0) : 0;
  const toSpend = c ? c.income - c.debt_paid - Math.max(0, c.invested) - Math.max(0, c.extra_invested ?? 0) : 0;
  const items: ChecklistItem[] = [];

  if (i.loanEmis > 0 || (c?.debt_paid ?? 0) > 0) items.push({
    id: "emis", label: "Pay your loan EMIs", href: "/month",
    done: (c?.debt_paid ?? 0) > 0,
    detail: (c?.debt_paid ?? 0) > 0 ? `${money(c!.debt_paid)} paid` : `${money(i.loanEmis)} due. Log it once paid`,
    reward: "Never miss one: late fees and credit score",
  });

  const target = i.plannedInvesting > 0 ? i.plannedInvesting : 0;
  items.push({
    id: "invest", label: target > 0 ? `Invest first: ${money(target)}` : "Invest first, then spend", href: "/month",
    done: target > 0 ? invested >= target * 0.95 : invested > 0,
    detail: invested > 0
      ? `${money(invested)}${target > 0 ? ` of ${money(target)}` : ""} invested${i.goalsMonthly > 0 ? ` · ${money(i.goalsMonthly)} of the plan is for your goals` : ""}`
      : `On salary day, before spending${i.goalsMonthly > 0 ? ` · includes ${money(i.goalsMonthly)} for your goals` : ""}`,
    reward: "The habit that builds freedom",
  });

  const judged = Boolean(c) && c!.expenses > 0;
  items.push({
    id: "spend", label: "Spend only what’s left", href: "/month",
    done: judged && c!.expenses <= toSpend && i.dayOfMonth >= 25,
    detail: !judged ? `After EMIs and investing, the rest is your spending money`
      : c!.expenses <= toSpend ? `${money(c!.expenses)} spent of ${money(Math.max(0, toSpend))}${i.dayOfMonth < 25 ? " so far: ticks at month end if you stay within" : ""}`
      : `${money(c!.expenses - toSpend)} over what was left. Slow down for the rest of the month`,
    reward: "Live below your means",
  });

  items.push({
    id: "log", label: `Log ${i.monthName}’s money`, href: "/month", done: Boolean(c),
    detail: c ? "Logged ✓ Your FIRE progress is up to date" : "30 seconds, or just say it with 🎙️",
    reward: "+60 XP · keeps your streak",
  });

  if (i.lastMonthName) items.push({
    id: "close", label: `Close ${i.lastMonthName}: add EPF, NPS, SIPs to balances`, href: "/month#close", done: i.lastMonthClosed,
    detail: i.lastMonthClosed ? "Balances are up to date" : "One tap, so net worth and FIRE progress stay true",
    reward: "Keeps your numbers honest",
  });

  if (i.emergencyMonths < 6 && i.monthlySpending > 0) items.push({
    id: "buffer", label: "Grow your safety buffer to 6 months", href: "/profile", done: false,
    detail: `${i.emergencyMonths.toFixed(1)} of 6 months · ${money(Math.max(0, (6 - i.emergencyMonths) * i.monthlySpending))} to go`,
    reward: "Leave room for error",
  });

  items.push({
    id: "lesson", label: "This week’s book lesson", href: "#lesson", done: i.lessonThisWeek,
    detail: i.lessonThisWeek ? "Done this week ✓" : "2 minutes, one idea from a money book",
    reward: "+50 XP",
  });
  return items;
}
