/**
 * Home's "This month" card: the budget in the order FIREpath teaches it —
 * money in → loan EMIs → invest first → spend what's left. Pure, so it's testable.
 */
export type PulseInput = { income: number; debt_paid: number; invested: number; extra_invested?: number; salary_savings?: number; expenses: number };

export type MonthPulse = {
  moneyIn: number;      // reached the bank
  emis: number;
  invested: number;     // from the bank (incl. bonus investing)
  fromSalary: number;   // EPF / NPS cut from salary
  toSpend: number;      // money in − EMIs − invested
  spent: number;
  left: number;         // toSpend − spent (negative = over)
  investedPct: number;  // invested (bank + salary) as % of everything earned
  paidFirst: boolean;   // invested something before spending
  verdict: "great" | "good" | "start" | "over";
};

export function monthPulse(row: PulseInput): MonthPulse {
  const moneyIn = Math.max(0, row.income);
  const emis = Math.max(0, row.debt_paid);
  const invested = Math.max(0, row.invested) + Math.max(0, row.extra_invested ?? 0);
  const fromSalary = Math.max(0, row.salary_savings ?? 0);
  const spent = Math.max(0, row.expenses);
  const toSpend = moneyIn - emis - invested;
  const left = toSpend - spent;
  const earned = moneyIn + fromSalary;
  const investedPct = earned > 0 ? ((invested + fromSalary) / earned) * 100 : 0;
  const verdict = left < 0 ? "over" : investedPct >= 30 ? "great" : investedPct >= 20 ? "good" : "start";
  return { moneyIn, emis, invested, fromSalary, toSpend, spent, left, investedPct, paidFirst: invested + fromSalary > 0, verdict };
}
