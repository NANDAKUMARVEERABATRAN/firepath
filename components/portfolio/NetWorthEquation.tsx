import Link from "next/link";

type Props = {
  assets: number;
  loans: number;
  /** Part of `loans` that is the home loan, when known (shown as a split under the loans figure). */
  homeLoan?: number;
  money: (value: number) => string;
  /** Where to add or update loans; omit on the page that already lists them. */
  loansHref?: string;
};

/**
 * Everything you own − outstanding loans = net worth.
 * Shown wherever an "overall assets" figure appears, so the gap between the two numbers is never a mystery.
 */
export default function NetWorthEquation({ assets, loans, homeLoan = 0, money, loansHref }: Props) {
  const otherLoans = Math.max(0, loans - homeLoan);
  const split = homeLoan > 0 && otherLoans > 0 ? `Home loan ${money(homeLoan)} · other loans ${money(otherLoans)}` : homeLoan > 0 ? "Home loan" : loans > 0 ? "Personal, car, education, card…" : "No loans entered";
  return <section className="nw-equation" aria-label={`Net worth: ${money(assets)} owned minus ${money(loans)} in loans equals ${money(assets - loans)}`}>
    <div><span>💼 Everything you own</span><strong>{money(assets)}</strong><small>Investments, savings, home, vehicles, gold</small></div>
    <b className="nw-op" aria-hidden="true">−</b>
    <div className="nw-loans"><span>🧾 Outstanding loans</span><strong>{money(loans)}</strong><small>{split}{loansHref && <> · <Link href={loansHref}>{loans > 0 ? "update" : "add"}</Link></>}</small></div>
    <b className="nw-op" aria-hidden="true">=</b>
    <div className={`nw-result${assets - loans < 0 ? " neg" : ""}`}><span>Net worth</span><strong>{money(assets - loans)}</strong><small>What you’d have if you sold everything and cleared every loan</small></div>
  </section>;
}
