/**
 * "My money rule": the person picks ONE principle from a money book to live by. Every logged month is checked
 * against it (kept / missed), and kept months level the rule up: Seedling → Bronze → Silver → Gold → Diamond.
 * The rule then shapes the app: Home shows it first, This month shows live whether it's kept, and the weekly
 * lesson leans towards that book. Each rule is our own short summary of a widely taught idea associated with the book
 * (no quotes or text from the books); FIREpath is not affiliated with the authors or publishers. Checked only on months the person logged themselves (not auto-filled ones).
 */

export type MonthFacts = {
  month_start: string;
  income: number; // take-home that reached the bank
  salary_savings?: number; // EPF/NPS from salary
  expenses: number;
  invested: number; // from the bank
  extra_invested?: number; // invested bonus
  auto_filled?: boolean;
};

export type RuleCheck = { kept: boolean; detail: string };
type Ctx = { earned: number; rate: number; investedTotal: number; prev: MonthFacts | null; usualSpend: number | null };

export type MoneyRule = {
  id: string;
  emoji: string;
  title: string;
  book: string;
  author: string;
  idea: string; // the principle in one line
  test: string; // what "kept this month" means
  lessonBooks: string[]; // lessons to lean towards
  check: (m: MonthFacts, c: Ctx) => RuleCheck;
};

const pct = (v: number) => `${Math.round(v)}%`;

export const MONEY_RULES: MoneyRule[] = [
  {
    id: "pay-first", emoji: "💰", title: "Pay yourself first", book: "Rich Dad Poor Dad", author: "Robert Kiyosaki",
    idea: "Before rent, bills or shopping, the first payment each month goes to your future self.",
    test: "Invest at least 10% of your take-home every month",
    lessonBooks: ["Rich Dad Poor Dad"],
    check: (m, c) => { const share = m.income > 0 ? (c.investedTotal / m.income) * 100 : 0; return { kept: share >= 10, detail: `Invested ${pct(share)} of take-home (rule: 10%+)` }; },
  },
  {
    id: "tenth", emoji: "🏺", title: "Keep a tenth of all you earn", book: "The Richest Man in Babylon", author: "George S. Clason",
    idea: "A part of everything you earn is yours to keep. Never spend it all.",
    test: "Keep at least 10% of what you earn (spend 90% or less)",
    lessonBooks: ["The Richest Man in Babylon"],
    check: (_m, c) => ({ kept: c.rate >= 10, detail: `Kept ${pct(c.rate)} of what you earned (rule: 10%+)` }),
  },
  {
    id: "below-means", emoji: "🏡", title: "Live below your means", book: "The Millionaire Next Door", author: "Thomas J. Stanley",
    idea: "Most millionaires look ordinary: they spend far less than they could.",
    test: "Keep at least 30% of what you earn",
    lessonBooks: ["The Millionaire Next Door"],
    check: (_m, c) => ({ kept: c.rate >= 30, detail: `Kept ${pct(c.rate)} of what you earned (rule: 30%+)` }),
  },
  {
    id: "enough", emoji: "⚖️", title: "Know what “enough” is", book: "The Psychology of Money", author: "Morgan Housel",
    idea: "Decide how much is enough for you, so a bigger salary doesn’t automatically mean bigger spending.",
    test: "Spend no more than your usual month (+5%)",
    lessonBooks: ["The Psychology of Money"],
    check: (m, c) => c.usualSpend === null
      ? { kept: c.rate >= 10, detail: "First month: kept if you saved 10%+ (we learn your usual spending from here)" }
      : { kept: m.expenses <= c.usualSpend * 1.05, detail: `Spent ${pct(c.usualSpend > 0 ? (m.expenses / c.usualSpend) * 100 : 100)} of your usual month (rule: 105% or less)` },
  },
  {
    id: "grow-sip", emoji: "📈", title: "Automate it, then grow it", book: "I Will Teach You to Be Rich", author: "Ramit Sethi",
    idea: "Set investing on autopilot and never let it go backwards. Raise it with every raise.",
    test: "Invest every month, never less than the month before",
    lessonBooks: ["I Will Teach You to Be Rich"],
    check: (m, c) => {
      const prev = c.prev ? c.prev.invested + (c.prev.extra_invested ?? 0) : null;
      const kept = c.investedTotal > 0 && (prev === null || c.investedTotal >= prev * 0.98);
      return { kept, detail: c.investedTotal <= 0 ? "Nothing invested this month" : prev === null ? "Invested this month" : kept ? "Invested as much as or more than last month" : "Invested less than last month" };
    },
  },
  {
    id: "need-less", emoji: "🔥", title: "Need less, be free sooner", book: "Early Retirement Extreme", author: "Jacob Lund Fisker",
    idea: "Every rupee you don’t need is a rupee that buys freedom twice: saved now, not needed later.",
    test: "Keep at least 50% of what you earn",
    lessonBooks: ["Early Retirement Extreme", "Your Money or Your Life"],
    check: (_m, c) => ({ kept: c.rate >= 50, detail: `Kept ${pct(c.rate)} of what you earned (rule: 50%+)` }),
  },
];

export const ruleById = (id: string | null | undefined) => MONEY_RULES.find(r => r.id === id) ?? null;

export const RULE_LEVELS = [
  { min: 0, name: "Just started", emoji: "🌱" },
  { min: 1, name: "Seedling", emoji: "🌿" },
  { min: 3, name: "Bronze", emoji: "🥉" },
  { min: 6, name: "Silver", emoji: "🥈" },
  { min: 12, name: "Gold", emoji: "🥇" },
  { min: 24, name: "Diamond", emoji: "💎" },
] as const;

export const XP_PER_KEPT_MONTH = 30;
export const ruleXp = (keptMonths: number) => Math.min(36, Math.max(0, keptMonths)) * XP_PER_KEPT_MONTH;

const monthIndex = (key: string) => { const [y, m] = key.split("-").map(Number); return y * 12 + m - 1; };

/** Checks one month (also used live on This month, before saving). `history` = other logged months. */
export function checkMonth(rule: MoneyRule, month: MonthFacts, history: MonthFacts[]): RuleCheck {
  const earned = month.income + (month.salary_savings ?? 0);
  const rate = earned > 0 ? ((earned - month.expenses) / earned) * 100 : 0;
  const before = history.filter(h => !h.auto_filled && h.month_start < month.month_start).sort((a, b) => b.month_start.localeCompare(a.month_start));
  const usual = before.slice(0, 3);
  return rule.check(month, {
    earned, rate, investedTotal: month.invested + (month.extra_invested ?? 0),
    prev: before[0] && monthIndex(before[0].month_start) === monthIndex(month.month_start) - 1 ? before[0] : null,
    usualSpend: usual.length ? usual.reduce((s, h) => s + h.expenses, 0) / usual.length : null,
  });
}

export type RuleProgress = {
  months: { month_start: string; kept: boolean; detail: string }[]; // oldest first, logged months only
  kept: number; // months kept in total (never goes down)
  streak: number; // kept months in a row, ending with the latest logged month (a gap or a miss breaks it)
  best: number;
  level: (typeof RULE_LEVELS)[number];
  next: (typeof RULE_LEVELS)[number] | null;
  toNext: number; // kept months to the next level
};

export function ruleProgress(rule: MoneyRule, checkins: MonthFacts[], since?: string | null): RuleProgress {
  const real = checkins.filter(c => !c.auto_filled && (!since || c.month_start >= since)).sort((a, b) => a.month_start.localeCompare(b.month_start));
  const months = real.map(m => ({ month_start: m.month_start, ...checkMonth(rule, m, checkins) }));
  let streak = 0, best = 0, run = 0, prev: number | null = null;
  for (const m of months) {
    const i = monthIndex(m.month_start);
    run = m.kept ? (prev !== null && i === prev + 1 && run > 0 ? run + 1 : 1) : 0;
    best = Math.max(best, run);
    prev = i;
  }
  streak = run;
  const kept = months.filter(m => m.kept).length;
  const level = [...RULE_LEVELS].reverse().find(l => kept >= l.min) ?? RULE_LEVELS[0];
  const next = RULE_LEVELS.find(l => l.min > kept) ?? null;
  return { months, kept, streak, best, level, next, toNext: next ? next.min - kept : 0 };
}

/** Which rule fits this person best right now (a suggestion, they choose). */
export function suggestRule(savingsRate: number | null, investing: boolean): MoneyRule {
  if (!investing) return MONEY_RULES[0]; // pay yourself first
  if (savingsRate === null || savingsRate < 10) return MONEY_RULES[1];
  if (savingsRate < 30) return MONEY_RULES[4];
  if (savingsRate < 50) return MONEY_RULES[2];
  return MONEY_RULES[5];
}

export const RULE_KEY = (userId: string) => `ff-money-rule-${userId}`;
