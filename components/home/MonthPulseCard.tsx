import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { monthPulse, type PulseInput } from "@/lib/monthPulse";

/**
 * Pillar 2 on Home: this month's budget in FIREpath's order (money in → EMIs → invest first → spend the rest),
 * as one bar, plus the pay-yourself-first check. Links to This month.
 */
export default function MonthPulseCard({ row, monthName, autoFilled, money, logMonthName }: { row: PulseInput | null; monthName: string; autoFilled?: boolean; money: (v: number) => string; /** Showing last month because this one isn’t logged yet. */ logMonthName?: string }) {
  if (!row || row.income <= 0) return <Link href="/month" className="mp-card mp-empty">
    <div><small>💰 {monthName.toUpperCase()} BUDGET</small><strong>Not logged yet</strong><span>Money in → EMIs → invest first → spend the rest. Log it in 30 seconds.</span></div>
    <ChevronRight size={18} />
  </Link>;

  const p = monthPulse(row);
  const base = Math.max(1, p.moneyIn);
  const pct = (v: number) => `${Math.max(0, (v / base) * 100)}%`;
  const verdict = {
    great: `🚀 ${p.investedPct.toFixed(0)}% invested first: FIRE pace.`,
    good: `✅ ${p.investedPct.toFixed(0)}% invested first: healthy.`,
    start: p.paidFirst ? `🌱 ${p.investedPct.toFixed(0)}% invested first. Aim for 20%+.` : "🌱 Nothing invested yet this month. Invest first, then spend.",
    over: `⚠️ ${money(-p.left)} over your spending money. Trim the rest of the month.`,
  }[p.verdict];

  return <Link href="/month" className="mp-card">
    <div className="mp-head"><small>💰 {monthName.toUpperCase()} BUDGET{logMonthName ? " · LAST MONTH" : autoFilled ? " · USUAL NUMBERS, CHECK THEM" : ""}</small><span>{logMonthName ? `Log ${logMonthName}` : "This month"} <ChevronRight size={14} /></span></div>
    <div className="mp-bar" role="img" aria-label={`Of ${money(p.moneyIn)}: EMIs ${money(p.emis)}, invested ${money(p.invested)}, spent ${money(p.spent)}, ${p.left >= 0 ? `left ${money(p.left)}` : `over by ${money(-p.left)}`}`}>
      {p.emis > 0 && <i className="emi" style={{ width: pct(p.emis) }} />}
      {p.invested > 0 && <i className="inv" style={{ width: pct(p.invested) }} />}
      {p.spent > 0 && <i className={`spent${p.left < 0 ? " over" : ""}`} style={{ width: pct(Math.min(p.spent, Math.max(0, p.toSpend)) || p.spent) }} />}
      {p.left > 0 && <i className="left" style={{ width: pct(p.left) }} />}
    </div>
    <ol className="mp-steps">
      <li><span>Money in</span><b>{money(p.moneyIn)}</b></li>
      <li className="emi"><span>EMIs</span><b>{money(p.emis)}</b></li>
      <li className="inv"><span>Invested first</span><b>{money(p.invested)}</b></li>
      <li className="spent"><span>Spent</span><b>{money(p.spent)}</b></li>
      <li className={p.left < 0 ? "over" : "left"}><span>{p.left < 0 ? "Over" : "Left"}</span><b>{money(Math.abs(p.left))}</b></li>
    </ol>
    <p className={`mp-verdict ${p.verdict}`}>{verdict}{p.fromSalary > 0 ? ` (incl. ${money(p.fromSalary)} EPF/NPS from salary)` : ""}</p>
  </Link>;
}
