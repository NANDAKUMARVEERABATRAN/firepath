/**
 * "Close the month": the money a check-in says went into savings (EPF and NPS cut from salary, SIPs and
 * other investing from the bank) is proposed as additions to the matching portfolio items, so balances,
 * net worth and FIRE progress move every month instead of waiting for a manual update.
 * Nothing is applied without the person confirming, and a month is applied at most once.
 */

export type CloseAccount = { id: string; name: string; kind: string; investment_type: string | null; current_value: number; fire_treatment: string; goal_id?: string | null };
export type CloseMonth = { salary_pf: number; salary_pension: number; invested: number; extra_invested: number };
export type CloseSource = "epf" | "nps" | "invested";
export type CloseRow = { key: string; source: CloseSource; accountId: string; accountName: string; current: number; add: number; countsForFire: boolean };
export type CloseMissing = { source: CloseSource; amount: number; label: string };
export type ClosePlan = { rows: CloseRow[]; missing: CloseMissing[]; total: number };
/** Stored on the check-in (migration 0041) so a month is never added twice. */
export type AppliedMark = { at: string; skipped?: boolean; epf?: number; nps?: number; invested?: number };

export const SOURCE_LABEL: Record<CloseSource, string> = { epf: "EPF from salary", nps: "NPS from salary", invested: "Invested this month" };
const MISSING_LABEL: Record<CloseSource, string> = { epf: "Add your EPF balance in Portfolio", nps: "Add your NPS balance in Portfolio", invested: "Add your mutual funds in Portfolio" };

const money = (v: number) => (Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
const assets = (accounts: CloseAccount[], types: string[]) => accounts.filter(a => a.kind === "asset" && a.investment_type !== null && types.includes(a.investment_type));
const counts = (a: CloseAccount) => a.fire_treatment === "available" && !a.goal_id;

/** Splits an amount across items in proportion to their balance (equal split if all are empty). Whole rupees; the biggest item takes the rounding. */
export function splitByValue(amount: number, items: { current_value: number }[]): number[] {
  if (!items.length || amount <= 0) return items.map(() => 0);
  const total = items.reduce((s, i) => s + Math.max(0, i.current_value), 0);
  const raw = items.map(i => (total > 0 ? (Math.max(0, i.current_value) / total) * amount : amount / items.length));
  const parts = raw.map(Math.floor);
  const biggest = raw.indexOf(Math.max(...raw));
  parts[biggest] += Math.round(amount) - parts.reduce((s, p) => s + p, 0);
  return parts;
}

export function buildClosePlan(month: CloseMonth, accounts: CloseAccount[]): ClosePlan {
  const rows: CloseRow[] = [];
  const missing: CloseMissing[] = [];
  const single = (source: CloseSource, amount: number, types: string[]) => {
    if (!amount) return;
    const target = assets(accounts, types).sort((a, b) => b.current_value - a.current_value)[0];
    if (!target) { missing.push({ source, amount, label: MISSING_LABEL[source] }); return; }
    rows.push({ key: `${source}-${target.id}`, source, accountId: target.id, accountName: target.name, current: target.current_value, add: amount, countsForFire: counts(target) });
  };
  single("epf", money(month.salary_pf), ["provident_fund"]);
  single("nps", money(month.salary_pension), ["nps_tier_1", "nps_tier_2"]);

  // SIPs mostly go to mutual funds; if there are none, stocks. Split by size (the person can edit each line).
  const invested = money(month.invested) + money(month.extra_invested);
  if (invested) {
    const funds = assets(accounts, ["mutual_fund"]);
    const targets = funds.length ? funds : assets(accounts, ["stocks"]);
    if (!targets.length) missing.push({ source: "invested", amount: invested, label: MISSING_LABEL.invested });
    else splitByValue(invested, targets).forEach((add, i) => { if (add > 0) rows.push({ key: `invested-${targets[i].id}`, source: "invested", accountId: targets[i].id, accountName: targets[i].name, current: targets[i].current_value, add, countsForFire: counts(targets[i]) }); });
  }
  return { rows, missing, total: rows.reduce((s, r) => s + r.add, 0) };
}

/** What applying the chosen lines does: new balance per item, and the change in net worth and FIRE portfolio. */
export function applyClose(rows: CloseRow[], chosen: Record<string, number>): { updates: { id: string; value: number }[]; netWorth: number; firePortfolio: number } {
  const byAccount = new Map<string, { current: number; add: number }>();
  let firePortfolio = 0;
  for (const r of rows) {
    const add = money(chosen[r.key] ?? 0);
    if (!add) continue;
    const prev = byAccount.get(r.accountId) ?? { current: r.current, add: 0 };
    byAccount.set(r.accountId, { current: prev.current, add: prev.add + add });
    if (r.countsForFire) firePortfolio += add;
  }
  const updates = [...byAccount].map(([id, v]) => ({ id, value: Math.round((v.current + v.add) * 100) / 100 }));
  return { updates, netWorth: [...byAccount.values()].reduce((s, v) => s + v.add, 0), firePortfolio };
}

/** A saved month with money going into savings that hasn't been added to the portfolio (or skipped) yet. */
export const needsClose = (row: CloseMonth & { portfolio_applied?: AppliedMark | null; auto_filled?: boolean }) =>
  !row.auto_filled && !row.portfolio_applied && money(row.salary_pf) + money(row.salary_pension) + money(row.invested) + money(row.extra_invested) > 0;

export function readApplied(raw: unknown): AppliedMark | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  return typeof r.at === "string" ? { at: r.at, skipped: r.skipped === true, epf: Number(r.epf ?? 0), nps: Number(r.nps ?? 0), invested: Number(r.invested ?? 0) } : null;
}
