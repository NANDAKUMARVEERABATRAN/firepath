/**
 * Debt-free plan: list every loan, then show how to close them faster and what that does to FIRE.
 *
 * Two plans are compared with the SAME money going out each month (EMIs + the extra amount):
 *  - "Just pay EMIs": each loan runs its normal course; the extra is invested, and each loan's EMI is invested once it closes.
 *  - "Debt-free plan": the extra (plus every EMI freed by a closed loan, the "snowball") goes to one loan at a time;
 *    once the loans worth prepaying are gone, everything is invested.
 * Which loans are worth prepaying: by default only those costing more than the expected investment return
 * (credit cards, personal loans…). Cheap loans like a home loan usually cost less than equity returns, so the extra
 * is better invested; the person can choose to prepay everything for peace of mind.
 * Educational illustration only: simple monthly interest, fixed rates, no prepayment charges or tax benefits.
 */

export type LoanInput = { id: string; name: string; category: string; balance: number; rate: number | null; emi: number | null };
export type Loan = { id: string; name: string; category: string; balance: number; rate: number; emi: number; rateEstimated: boolean; emiEstimated: boolean };
export type Strategy = "avalanche" | "snowball";
export type PrepayScope = "costly" | "all";

/** Typical Indian rates when the person hasn't entered one (shown as "estimated"). */
export const TYPICAL_RATE: Record<string, number> = { home_loan: 8.5, vehicle_loan: 9.5, education_loan: 10, gold_loan: 9.5, personal_loan: 14, credit_card: 42, other: 12 };
const LABELS: Record<string, string> = { home_loan: "Home loan", vehicle_loan: "Vehicle loan", education_loan: "Education loan", gold_loan: "Gold loan", personal_loan: "Personal loan", credit_card: "Credit card", other: "Loan" };
export const loanLabel = (category: string) => LABELS[category] ?? "Loan";

/** Fills a missing rate or EMI with a sensible estimate (credit card: 5% of the balance; others: a 10-year repayment). */
export function normalizeLoans(inputs: LoanInput[]): Loan[] {
  return inputs.filter(l => l.balance > 0).map(l => {
    const rateEstimated = !(l.rate !== null && l.rate > 0);
    const rate = rateEstimated ? TYPICAL_RATE[l.category] ?? 12 : (l.rate as number);
    const emiEstimated = !(l.emi !== null && l.emi > 0);
    const emi = emiEstimated ? Math.ceil(l.category === "credit_card" ? Math.max(l.balance * 0.05, 500) : emiFor(l.balance, rate, 120)) : (l.emi as number);
    return { id: l.id, name: l.name || loanLabel(l.category), category: l.category, balance: l.balance, rate, emi, rateEstimated, emiEstimated };
  });
}

/** Standard EMI for a loan repaid over `months`. */
export function emiFor(balance: number, ratePercent: number, months: number): number {
  const r = ratePercent / 1200;
  if (r === 0) return balance / months;
  return (balance * r) / (1 - Math.pow(1 + r, -months));
}

export type Wealth = { portfolio: number; investing: number; fireTarget: number; returnPercent: number; inflationPercent: number };
export type PlanOptions = { extra: number; strategy: Strategy; scope: PrepayScope };

export type Payoff = { id: string; name: string; month: number | null; interest: number };
export type PlanRun = {
  debtFreeMonth: number | null; // months from now until every loan is closed (null: not within 50 years)
  interest: number; // total interest paid
  payoffs: Payoff[]; // per loan, in the order they close
  fireMonth: number | null; // months until the portfolio reaches the (inflation-growing) FIRE number
};

const MAX_MONTHS = 600;

/** Order in which loans receive the extra money. */
export function prepayOrder(loans: Loan[], strategy: Strategy, scope: PrepayScope, returnPercent: number): Loan[] {
  const eligible = loans.filter(l => scope === "all" || worthPrepaying(l, returnPercent));
  return [...eligible].sort((a, b) => strategy === "avalanche" ? b.rate - a.rate || a.balance - b.balance : a.balance - b.balance || b.rate - a.rate);
}

/** A loan costing more than investments are expected to earn is worth prepaying. */
export const worthPrepaying = (loan: Loan, returnPercent: number) => loan.rate > returnPercent;

/** Month-by-month simulation. `prepay` false = just pay EMIs and invest the extra and freed EMIs. */
export function simulate(loans: Loan[], wealth: Wealth, options: PlanOptions, prepay: boolean): PlanRun {
  const balance = new Map(loans.map(l => [l.id, l.balance]));
  const interest = new Map(loans.map(l => [l.id, 0]));
  const closed = new Map<string, number>();
  const order = prepay ? prepayOrder(loans, options.strategy, options.scope, wealth.returnPercent).map(l => l.id) : [];
  const grow = 1 + wealth.returnPercent / 1200;
  const inflate = Math.pow(1 + wealth.inflationPercent / 100, 1 / 12);
  let portfolio = Math.max(0, wealth.portfolio), target = wealth.fireTarget, fireMonth: number | null = portfolio >= target && target > 0 ? 0 : null;
  let totalInterest = 0;

  for (let month = 1; month <= MAX_MONTHS; month += 1) {
    portfolio *= grow;
    target *= inflate;
    let pool = Math.max(0, options.extra);
    for (const loan of loans) {
      let b = balance.get(loan.id)!;
      if (b <= 0) { pool += loan.emi; continue; } // freed EMI
      const i = (b * loan.rate) / 1200;
      b += i; totalInterest += i; interest.set(loan.id, interest.get(loan.id)! + i);
      const pay = Math.min(loan.emi, b);
      b -= pay; pool += loan.emi - pay; // the unused part of a final EMI is free money too
      balance.set(loan.id, b);
    }
    if (prepay) {
      for (const id of order) {
        if (pool <= 0) break;
        const b = balance.get(id)!;
        if (b <= 0) continue;
        const pay = Math.min(pool, b);
        balance.set(id, b - pay); pool -= pay;
      }
    }
    for (const loan of loans) if (!closed.has(loan.id) && balance.get(loan.id)! <= 0.5) { closed.set(loan.id, month); balance.set(loan.id, 0); }
    portfolio += Math.max(0, wealth.investing) + pool;
    if (fireMonth === null && target > 0 && portfolio >= target) fireMonth = month;
    if (closed.size === loans.length && fireMonth !== null) break;
  }

  const payoffs = loans.map(l => ({ id: l.id, name: l.name, month: closed.get(l.id) ?? null, interest: interest.get(l.id)! }))
    .sort((a, b) => (a.month ?? Infinity) - (b.month ?? Infinity));
  const debtFreeMonth = closed.size === loans.length ? Math.max(0, ...closed.values()) : null;
  return { debtFreeMonth, interest: totalInterest, payoffs, fireMonth };
}

export type DebtPlan = {
  loans: Loan[];
  totalDebt: number;
  totalEmi: number;
  costly: Loan[]; // costing more than the expected return
  growing: Loan[]; // EMI doesn't even cover the monthly interest
  order: Loan[]; // who gets the extra money, first to last
  baseline: PlanRun;
  plan: PlanRun;
  monthsSooner: number | null; // debt-free sooner by
  interestSaved: number;
  fireMonthsSooner: number | null; // FIRE sooner by (negative = later)
};

export function buildDebtPlan(inputs: LoanInput[], wealth: Wealth, options: PlanOptions): DebtPlan {
  const loans = normalizeLoans(inputs);
  const baseline = simulate(loans, wealth, options, false);
  const plan = simulate(loans, wealth, options, true);
  return {
    loans,
    totalDebt: loans.reduce((s, l) => s + l.balance, 0),
    totalEmi: loans.reduce((s, l) => s + l.emi, 0),
    costly: loans.filter(l => worthPrepaying(l, wealth.returnPercent)),
    growing: loans.filter(l => l.emi <= (l.balance * l.rate) / 1200),
    order: prepayOrder(loans, options.strategy, options.scope, wealth.returnPercent),
    baseline, plan,
    monthsSooner: baseline.debtFreeMonth !== null && plan.debtFreeMonth !== null ? baseline.debtFreeMonth - plan.debtFreeMonth : null,
    interestSaved: Math.max(0, baseline.interest - plan.interest),
    fireMonthsSooner: baseline.fireMonth !== null && plan.fireMonth !== null ? baseline.fireMonth - plan.fireMonth : null,
  };
}

/** "3 yrs 4 mo", "8 months". */
export function durationLabel(months: number): string {
  const y = Math.floor(months / 12), m = months % 12;
  if (!y) return `${m} month${m === 1 ? "" : "s"}`;
  return m ? `${y} yr${y === 1 ? "" : "s"} ${m} mo` : `${y} year${y === 1 ? "" : "s"}`;
}

/** Month-and-year label `months` from `now` ("Mar 2029"). */
export function monthFromNow(months: number, now = new Date()): string {
  return new Date(now.getFullYear(), now.getMonth() + months, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

/** XP for loans closed (balance at 0 kept on the list as a trophy): +150 each, max 10. */
export const loansClosedXp = (closedCount: number) => Math.min(10, Math.max(0, closedCount)) * 150;
