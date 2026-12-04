"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, PiggyBank } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatCountryMoney, type CountryCode } from "@/lib/country";
import { applyClose, buildClosePlan, needsClose, SOURCE_LABEL, type AppliedMark, type CloseAccount, type CloseMonth } from "@/lib/monthClose";

const localKey = (userId: string, month: string) => `ff-month-closed-${userId}-${month}`;

/** Device fallback until migration 0041 is run. */
export function localApplied(userId: string, month: string): AppliedMark | null {
  try { const raw = window.localStorage.getItem(localKey(userId, month)); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

type Props = { userId: string; month: string; monthLabel: string; saved: CloseMonth & { auto_filled?: boolean }; applied: AppliedMark | null; code: CountryCode; onDone: (mark: AppliedMark) => void };

/**
 * After a month is saved: add its EPF, NPS and investing to the matching portfolio items in one tap,
 * so balances, net worth and FIRE progress stay true without retyping them.
 */
export default function MonthClose({ userId, month, monthLabel, saved, applied, code, onDone }: Props) {
  const [accounts, setAccounts] = useState<CloseAccount[] | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ lines: { name: string; value: number }[]; netWorth: number; fire: number } | null>(null);
  const money = (v: number) => formatCountryMoney(Math.round(v), code);
  const open = !applied && needsClose(saved);

  useEffect(() => {
    if (!open) return;
    const supabase = createClient();
    if (!supabase) return;
    void supabase.from("financial_accounts").select("id, name, kind, investment_type, current_value, fire_treatment, goal_id").eq("user_id", userId).eq("kind", "asset")
      .then(({ data }) => setAccounts(((data ?? []) as CloseAccount[]).map(a => ({ ...a, current_value: Number(a.current_value) }))));
  }, [open, userId, month]);

  const plan = useMemo(() => (accounts ? buildClosePlan(saved, accounts) : null), [accounts, saved]);
  useEffect(() => { if (plan) setAmounts(Object.fromEntries(plan.rows.map(r => [r.key, String(r.add)]))); }, [plan]);
  const chosen = useMemo(() => Object.fromEntries(Object.entries(amounts).map(([k, v]) => [k, Number(v) || 0])), [amounts]);
  const preview = plan ? applyClose(plan.rows, chosen) : null;

  async function mark(next: AppliedMark) {
    const supabase = createClient();
    if (!supabase) return;
    const { error: e } = await supabase.from("monthly_checkins").update({ portfolio_applied: next }).eq("user_id", userId).eq("month_start", month);
    if (e) { try { window.localStorage.setItem(localKey(userId, month), JSON.stringify(next)); } catch { /* storage unavailable */ } }
    onDone(next);
  }

  async function apply() {
    if (!plan || !preview?.updates.length) return;
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true); setError("");
    try {
      // Re-read balances right before writing, so an edit made elsewhere is never overwritten.
      const ids = preview.updates.map(u => u.id);
      const { data: fresh, error: readError } = await supabase.from("financial_accounts").select("id, name, current_value").in("id", ids);
      if (readError) throw readError;
      const now = new Date().toISOString();
      const lines: { name: string; value: number }[] = [];
      for (const id of ids) {
        const row = (fresh ?? []).find(f => f.id === id);
        if (!row) continue;
        const add = plan.rows.filter(r => r.accountId === id).reduce((s, r) => s + (chosen[r.key] ?? 0), 0);
        const value = Math.round((Number(row.current_value) + add) * 100) / 100;
        const { error: e } = await supabase.from("financial_accounts").update({ current_value: value, updated_at: now }).eq("id", id);
        if (e) throw e;
        lines.push({ name: row.name, value });
      }
      const sum = (source: string) => plan.rows.filter(r => r.source === source).reduce((s, r) => s + (chosen[r.key] ?? 0), 0);
      setResult({ lines, netWorth: preview.netWorth, fire: preview.firePortfolio });
      await mark({ at: now, epf: sum("epf"), nps: sum("nps"), invested: sum("invested") });
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn’t update your portfolio."); }
    finally { setBusy(false); }
  }

  if (result) return <section className="close-card done" id="close">
    <div className="close-head"><CheckCircle2 size={22} /><div><h2>Portfolio updated with {monthLabel}’s money</h2><p>Net worth <b>+{money(result.netWorth)}</b>{result.fire > 0 ? <> · FIRE portfolio <b>+{money(result.fire)}</b></> : null}. Your score, progress and freedom date use the new balances now.</p></div></div>
    <ul className="close-done">{result.lines.map(l => <li key={l.name}>{l.name}<b>{money(l.value)}</b></li>)}</ul>
    <div className="close-actions"><Link href="/accounts" className="button button-secondary">See Portfolio</Link><Link href="/journey" className="text-link">See your progress on Home <ArrowRight size={14} /></Link></div>
  </section>;

  if (applied) return <p className="close-applied" id="close"><CheckCircle2 size={15} /> {applied.skipped ? `You chose not to add ${monthLabel}’s money to your portfolio.` : `${monthLabel}’s EPF, NPS and investing were added to your portfolio on ${new Date(applied.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}.`} <Link href="/accounts">Portfolio →</Link></p>;
  if (!open || !plan) return null;

  return <section className="close-card" id="close" aria-labelledby="close-title">
    <div className="close-head"><PiggyBank size={22} /><div><h2 id="close-title">Add {monthLabel}’s money to your portfolio</h2><p>This month <b>{money(saved.salary_pf + saved.salary_pension + saved.invested + saved.extra_invested)}</b> went into savings. Add it to your balances so net worth and FIRE progress stay true. Change any amount before you add it.</p></div></div>
    {plan.rows.length > 0 && <div className="close-rows">{plan.rows.map(r => {
      const add = chosen[r.key] ?? 0;
      return <label key={r.key} className="close-row">
        <span className="close-what"><small>{SOURCE_LABEL[r.source]}</small><strong>{r.accountName}</strong><em>{money(r.current)} → {money(r.current + add)}{r.countsForFire ? "" : " · counts for later, not FIRE now"}</em></span>
        <span className="close-amt">+<input type="number" inputMode="numeric" min={0} value={amounts[r.key] ?? ""} onChange={e => setAmounts(a => ({ ...a, [r.key]: e.target.value }))} aria-label={`Amount to add to ${r.accountName}`} /></span>
      </label>;
    })}</div>}
    {plan.missing.map(m => <Link key={m.source} href="/accounts" className="close-missing">{SOURCE_LABEL[m.source]} {money(m.amount)}: there’s no matching item yet. <b>{m.label} →</b></Link>)}
    {preview && preview.updates.length > 0 && <p className="close-impact">Net worth <b>+{money(preview.netWorth)}</b> · FIRE portfolio <b>+{money(preview.firePortfolio)}</b></p>}
    <p className="close-note">Fund values also move with the market, so import your CAS statement now and then for exact values. EPF interest is added once a year: check your passbook then.</p>
    {error && <p className="delete-error" role="alert">{error}</p>}
    <div className="close-actions">
      <button type="button" className="button button-primary" disabled={busy || !preview?.updates.length} onClick={() => void apply()}>{busy ? "Updating…" : "Add to portfolio"}</button>
      <button type="button" className="text-link" disabled={busy} onClick={() => void mark({ at: new Date().toISOString(), skipped: true })}>Not this month</button>
    </div>
  </section>;
}
