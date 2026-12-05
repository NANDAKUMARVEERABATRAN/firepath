/**
 * Monthly principle check: how this month's numbers line up with four book principles
 * (our own summaries; FIREpath isn't affiliated with the books). Pure, so it's testable.
 * Each check links to its principle on Learn via `principleId` (ids from lib/moneyPrinciples.ts).
 */
export type CheckStatus = "pass" | "partial" | "miss" | "na";
export type PrincipleCheck = { principleId: "babylon-pay-first" | "mnd-below-means" | "richdad-debt" | "iwt-conscious"; title: string; status: CheckStatus; detail: string };

export type PrincipleCheckInput = {
  moneyIn: number;      // reached the bank (incl. any bonus)
  fromSalary: number;   // EPF / NPS cut from salary
  emis: number;
  invested: number;     // from the bank (incl. bonus investing)
  spent: number;
  limits?: Record<string, number>;    // category limits (0 / missing = none)
  spentBy?: Record<string, number>;   // spending per category
  labels?: Record<string, string>;    // category id → name, for the message
};

type Money = (v: number) => string;

export function principleCheck(i: PrincipleCheckInput, money: Money): { checks: PrincipleCheck[]; followed: number; counted: number } {
  const moneyIn = Math.max(0, i.moneyIn), emis = Math.max(0, i.emis), invested = Math.max(0, i.invested), fromSalary = Math.max(0, i.fromSalary), spent = Math.max(0, i.spent);
  const earned = moneyIn + fromSalary;
  const investedPct = earned > 0 ? ((invested + fromSalary) / earned) * 100 : 0;
  const left = moneyIn - emis - invested - spent;
  const emiPct = moneyIn > 0 ? (emis / moneyIn) * 100 : 0;

  const payFirst: PrincipleCheck = {
    principleId: "babylon-pay-first", title: "Pay yourself first",
    status: investedPct >= 10 ? "pass" : investedPct > 0 ? "partial" : "miss",
    detail: investedPct >= 10 ? `${Math.round(investedPct)}% invested before spending (${money(invested + fromSalary)}).`
      : investedPct > 0 ? `${investedPct.toFixed(1)}% invested. Keep at least 10% of what you earn.`
      : "Nothing invested yet. Even a small SIP on salary day builds the habit.",
  };
  const belowMeans: PrincipleCheck = {
    principleId: "mnd-below-means", title: "Live below your means",
    status: left >= 0 ? "pass" : "miss",
    detail: left >= 0 ? `Spent within what was left after EMIs and investing${left > 0 ? `, with ${money(left)} to spare` : ""}.`
      : `Spent ${money(-left)} more than was left after EMIs and investing.`,
  };
  const debt: PrincipleCheck = {
    principleId: "richdad-debt", title: "Make borrowing costs visible",
    status: emis === 0 ? "pass" : emiPct <= 30 ? "pass" : emiPct <= 50 ? "partial" : "miss",
    detail: emis === 0 ? "No loan EMIs this month: all your income works for you."
      : emiPct <= 30 ? `EMIs take ${Math.round(emiPct)}% of your income: comfortable.`
      : emiPct <= 50 ? `EMIs take ${Math.round(emiPct)}% of your income. Under 30% leaves room to invest; see the Debt plan.`
      : `EMIs take ${Math.round(emiPct)}% of your income. Closing the costliest loan first frees the most.`,
  };
  const limited = Object.entries(i.limits ?? {}).filter(([, v]) => v > 0);
  const over = limited.filter(([c, v]) => (i.spentBy?.[c] ?? 0) > v).map(([c]) => i.labels?.[c] ?? c);
  const conscious: PrincipleCheck = {
    principleId: "iwt-conscious", title: "Spend on what you love, cut the rest",
    status: !limited.length ? "na" : !over.length ? "pass" : over.length < limited.length ? "partial" : "miss",
    detail: !limited.length ? "Set limits on two or three categories you want to keep in check."
      : !over.length ? `Within all ${limited.length} of your category limits.`
      : `Over the limit in ${over.slice(0, 3).join(", ")}${over.length > 3 ? ` and ${over.length - 3} more` : ""}.`,
  };
  const checks = [payFirst, belowMeans, debt, conscious];
  const counted = checks.filter(c => c.status !== "na").length;
  return { checks, followed: checks.filter(c => c.status === "pass").length, counted };
}
