"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Landmark, Plus, Trash2 } from "lucide-react";
import Header from "@/components/layout/Header";
import ConnectedTo from "@/components/layout/ConnectedTo";
import Footer from "@/components/layout/Footer";
import Celebration from "@/components/game/Celebration";
import VoiceEntry from "@/components/forms/VoiceEntry";
import { parseSpokenLoans, type SpokenLoan } from "@/lib/loanVoice";
import { createClient } from "@/lib/supabase/client";
import { loadFinancialState, type FinancialState } from "@/lib/financialState";
import { getFireScore } from "@/lib/fireScore";
import { investingPerMonth } from "@/lib/extraInvesting";
import { countryFromCurrency, formatCountryMoney } from "@/lib/country";
import { buildDebtPlan, durationLabel, loanLabel, monthFromNow, TYPICAL_RATE, worthPrepaying, type PrepayScope, type Strategy } from "@/lib/debtPlan";
import PrincipleTag from "@/components/learn/PrincipleTag";

const CATEGORIES = ["home_loan", "vehicle_loan", "education_loan", "gold_loan", "personal_loan", "credit_card", "other"] as const;
const EMOJI: Record<string, string> = { home_loan: "🏠", vehicle_loan: "🚗", education_loan: "🎓", gold_loan: "🪙", personal_loan: "💸", credit_card: "💳", other: "🧾" };
const HIGH_INTEREST = new Set(["personal_loan", "credit_card"]);
const XP_PER_LOAN = 150;
type Draft = { balance: string; rate: string; emi: string };
const blankNew = { category: "personal_loan" as string, name: "", balance: "", rate: "", emi: "" };
const num = (v: string) => { const x = Number(v.replace(/,/g, "")); return Number.isFinite(x) && x > 0 ? x : 0; };

export default function DebtPage() {
  const [state, setState] = useState<FinancialState | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [adding, setAdding] = useState(false);
  const [fresh, setFresh] = useState(blankNew);
  const [saving, setSaving] = useState(false);
  const [extra, setExtra] = useState("");
  const [strategy, setStrategy] = useState<Strategy>("avalanche");
  const [scope, setScope] = useState<PrepayScope>("costly");
  const [celebrate, setCelebrate] = useState<{ title: string; detail: string } | null>(null);
  const [spoken, setSpoken] = useState<SpokenLoan[]>([]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) { setLoading(false); return; }
    void (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) { setMessage("Sign in to plan your way out of debt."); return; }
        const loaded = await loadFinancialState(supabase, session.user.id);
        setState(loaded);
        setExtra(current => current || (loaded.cutPlan?.monthly_total ? String(Math.round(loaded.cutPlan.monthly_total)) : ""));
      } catch (error) { setMessage(error instanceof Error ? error.message : "Could not load your loans."); }
      finally { setLoading(false); }
    })();
  }, [reload]);

  const code = countryFromCurrency(state?.profile?.currency);
  const money = (value: number) => formatCountryMoney(Math.round(value), code);
  const allLoans = useMemo(() => (state?.accounts ?? []).filter(a => a.kind === "liability"), [state]);
  const open = useMemo(() => allLoans.filter(a => a.current_value > 0), [allLoans]);
  const closed = useMemo(() => allLoans.filter(a => a.current_value <= 0), [allLoans]);

  const plan = useMemo(() => {
    if (!state) return null;
    const flow = state.scoreProfile ?? state.profile;
    const wealth = {
      portfolio: Math.max(0, state.profile?.investableAssets ?? 0),
      investing: flow ? investingPerMonth(flow) : 0,
      fireTarget: flow ? getFireScore(flow).fireTarget : 0,
      returnPercent: state.plan.expected_return,
      inflationPercent: state.plan.inflation_rate,
    };
    return buildDebtPlan(open.map(a => ({ id: a.id, name: a.name, category: a.category, balance: a.current_value, rate: a.interest_rate ?? null, emi: a.monthly_payment })), wealth, { extra: num(extra), strategy, scope });
  }, [state, open, extra, strategy, scope]);

  const takeHome = state?.scoreProfile?.monthly_income ?? state?.profile?.monthly_income ?? 0;
  const emiShare = plan && takeHome > 0 ? (plan.totalEmi / takeHome) * 100 : null;

  async function saveLoan(id: string) {
    const supabase = createClient();
    const d = drafts[id];
    if (!supabase || !d) return;
    setSaving(true);
    const { error } = await supabase.from("financial_accounts").update({ current_value: num(d.balance), interest_rate: num(d.rate) || null, monthly_payment: num(d.emi), updated_at: new Date().toISOString() }).eq("id", id);
    setSaving(false);
    if (error) { setMessage(error.message); return; }
    setDrafts(current => { const next = { ...current }; delete next[id]; return next; });
    setMessage("✅ Loan updated. Your plan below is recalculated.");
    setReload(v => v + 1);
  }

  async function addLoan() {
    const supabase = createClient();
    if (!supabase || !state) return;
    if (!num(fresh.balance)) { setMessage("Enter how much is still owed."); return; }
    setSaving(true);
    const { error } = await supabase.from("financial_accounts").insert({
      user_id: state.userId, kind: "liability", category: fresh.category, name: fresh.name.trim() || loanLabel(fresh.category),
      current_value: num(fresh.balance), interest_rate: num(fresh.rate) || null, monthly_payment: num(fresh.emi),
      is_high_interest: HIGH_INTEREST.has(fresh.category) || num(fresh.rate) >= 12, fire_treatment: "excluded",
    });
    setSaving(false);
    if (error) { setMessage(error.message); return; }
    setFresh(blankNew); setAdding(false);
    setMessage("✅ Loan added. Add every loan and card so the plan sees the full picture.");
    setReload(v => v + 1);
  }

  /** Loans heard by voice: update the only open loan of the same kind, otherwise add a new one. */
  async function saveSpoken() {
    const supabase = createClient();
    if (!supabase || !state) return;
    setSaving(true);
    let done = 0;
    for (const l of spoken) {
      const same = open.filter(a => a.category === l.category);
      const patch = { ...(l.balance ? { current_value: l.balance } : {}), ...(l.rate ? { interest_rate: l.rate } : {}), ...(l.emi ? { monthly_payment: l.emi } : {}), updated_at: new Date().toISOString() };
      const { error } = same.length === 1
        ? await supabase.from("financial_accounts").update(patch).eq("id", same[0].id)
        : l.balance ? await supabase.from("financial_accounts").insert({ user_id: state.userId, kind: "liability", category: l.category, name: l.name, current_value: l.balance, interest_rate: l.rate, monthly_payment: l.emi ?? 0, is_high_interest: HIGH_INTEREST.has(l.category) || (l.rate ?? 0) >= 12, fire_treatment: "excluded" }) : { error: null };
      if (error) { setMessage(error.message); break; }
      done += 1;
    }
    setSaving(false); setSpoken([]);
    if (done) { setMessage(`✅ Saved ${done} loan${done === 1 ? "" : "s"} from your voice. Check the numbers below.`); setReload(v => v + 1); }
  }

  async function markClosed(id: string, name: string) {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("financial_accounts").update({ current_value: 0, monthly_payment: 0, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) { setMessage(error.message); return; }
    setCelebrate({ title: `${name} is closed! 🎉`, detail: `One less EMI eating your income. +${XP_PER_LOAN} XP. Now send that EMI to the next loan, or invest it.` });
    setReload(v => v + 1);
  }

  async function removeLoan(id: string) {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("financial_accounts").delete().eq("id", id);
    if (error) setMessage(error.message); else setReload(v => v + 1);
  }

  const draftFor = (a: (typeof allLoans)[number]): Draft => drafts[a.id] ?? { balance: String(a.current_value), rate: a.interest_rate ? String(a.interest_rate) : "", emi: a.monthly_payment ? String(a.monthly_payment) : "" };
  const setDraft = (a: (typeof allLoans)[number], key: keyof Draft, value: string) => setDrafts(current => ({ ...current, [a.id]: { ...draftFor(a), [key]: value } }));
  const extraChips = code === "AE" ? [0, 500, 1000, 2000] : [0, 2000, 5000, 10000];

  return <><Header /><main className="debt-page container">
    {celebrate && <Celebration title={celebrate.title} detail={celebrate.detail} onClose={() => setCelebrate(null)} />}
    <div className="profile-heading"><p className="eyebrow"><Landmark size={14} /> DEBT-FREE PLAN</p><h1>Close your loans, then let the EMIs build your freedom.</h1><p>Debt is the biggest thing that keeps people from financial independence. List every loan and card, choose how much extra you can pay, and see your debt-free date and what it does to your FIRE date.</p><PrincipleTag id="richdad-debt" /></div>
    <ConnectedTo page="debt" />

    {loading ? <p className="profile-status">Loading your loans…</p> : !state ? <section className="profile-card"><p>{message || "Sign in to plan your way out of debt."}</p></section> : <>
      {message && <p className="profile-status" role="status">{message}</p>}

      {/* 1. Every loan, upfront: balance, rate, EMI */}
      <section className="debt-card">
        <div className="debt-head"><div><h2>Your loans</h2><p>Outstanding amount, interest rate and EMI. Exact rates make the plan right. Find them in your loan statement or bank app.</p></div>
          <button type="button" className="button button-secondary" onClick={() => setAdding(a => !a)}><Plus size={16} /> Add a loan</button></div>

        <details className="qn-voice debt-voice" open={!open.length}><summary>🎙️ Say your loans instead of typing</summary>
          <VoiceEntry hint="e.g. personal loan 3 lakh at 14 percent EMI 10k, credit card 80 thousand, home loan 24 lakh 8.5% EMI 32,000" hindiHint="जैसे: होम लोन 24 लाख 8.5 प्रतिशत, किस्त 32 हज़ार" applyLabel="Read my loans" onApply={text => { const found = parseSpokenLoans(text); setSpoken(found); setMessage(found.length ? "" : "Couldn’t find a loan in that. Say the loan type and amount, e.g. “car loan 4 lakh EMI 12k”."); }} />
          {spoken.length > 0 && <div className="debt-spoken">
            {spoken.map((l, i) => { const same = open.filter(a => a.category === l.category); return <div key={i} className="ql-row"><span>{EMOJI[l.category] ?? "🧾"} {l.name}{same.length === 1 ? <small> · updates “{same[0].name}”</small> : <small> · new</small>}</span><b>{l.balance ? money(l.balance) : "—"}</b><em>{l.rate ? `${l.rate}%` : "rate ?"} · {l.emi ? `EMI ${money(l.emi)}` : "EMI ?"}</em><button type="button" className="icon-button" aria-label="Remove" onClick={() => setSpoken(list => list.filter((_, j) => j !== i))}>×</button></div>; })}
            <div className="debt-actions"><button type="button" className="button button-primary" disabled={saving} onClick={() => void saveSpoken()}>{saving ? "Saving…" : `Save ${spoken.length} loan${spoken.length === 1 ? "" : "s"}`}</button><button type="button" className="text-link" onClick={() => setSpoken([])}>Cancel</button></div>
          </div>}
        </details>

        {adding && <div className="debt-add">
          <div className="debt-cats">{CATEGORIES.map(c => <button key={c} type="button" className={`preset-chip${fresh.category === c ? " on" : ""}`} aria-pressed={fresh.category === c} onClick={() => setFresh(f => ({ ...f, category: c }))}>{EMOJI[c]} {loanLabel(c)}</button>)}</div>
          <div className="debt-fields">
            <label>Name <input value={fresh.name} placeholder={loanLabel(fresh.category)} onChange={e => setFresh(f => ({ ...f, name: e.target.value }))} /></label>
            <label>Still owed <input inputMode="numeric" value={fresh.balance} onChange={e => setFresh(f => ({ ...f, balance: e.target.value }))} /></label>
            <label>Interest % a year <input inputMode="decimal" value={fresh.rate} placeholder={`~${TYPICAL_RATE[fresh.category]}`} onChange={e => setFresh(f => ({ ...f, rate: e.target.value }))} /></label>
            <label>EMI / month <input inputMode="numeric" value={fresh.emi} placeholder={fresh.category === "credit_card" ? "Minimum due" : ""} onChange={e => setFresh(f => ({ ...f, emi: e.target.value }))} /></label>
          </div>
          <div className="debt-actions"><button type="button" className="button button-primary" disabled={saving} onClick={() => void addLoan()}>{saving ? "Saving…" : "Save loan"}</button><button type="button" className="text-link" onClick={() => { setAdding(false); setFresh(blankNew); }}>Cancel</button></div>
        </div>}

        {!open.length && !adding && <div className="debt-empty">
          {closed.length ? <><span>🏆</span><div><strong>You’re debt-free!</strong><small>Every EMI you used to pay can now go into investments. That’s the fastest road to FIRE.</small></div></>
            : <><span>📝</span><div><strong>No loans recorded</strong><small>Have a home loan, car loan, personal loan or credit-card dues? Add them so your plan and net worth are true. No loans at all? Brilliant, you’re already ahead.</small></div></>}
        </div>}

        {open.length > 0 && <ul className="debt-list">{open.map(a => {
          const loan = plan?.loans.find(l => l.id === a.id);
          const d = draftFor(a);
          const changed = Boolean(drafts[a.id]);
          const costly = loan && plan ? worthPrepaying(loan, state.plan.expected_return) : false;
          const growing = plan?.growing.some(l => l.id === a.id);
          return <li key={a.id} className={`debt-loan${costly ? " costly" : ""}`}>
            <div className="debt-loan-top">
              <span className="debt-emoji">{EMOJI[a.category] ?? "🧾"}</span>
              <div><strong>{a.name}</strong><small>{loanLabel(a.category)}{loan ? ` · ${loan.rate}%${loan.rateEstimated ? " (typical, add yours)" : ""}` : ""}</small></div>
              <span className={`debt-tag ${costly ? "hot" : "calm"}`}>{costly ? "Close first" : "Keep EMI"}</span>
            </div>
            <div className="debt-fields compact">
              <label>Still owed <input inputMode="numeric" value={d.balance} onChange={e => setDraft(a, "balance", e.target.value)} /></label>
              <label>Interest % <input inputMode="decimal" value={d.rate} placeholder={`~${TYPICAL_RATE[a.category] ?? 12}`} onChange={e => setDraft(a, "rate", e.target.value)} /></label>
              <label>EMI / month <input inputMode="numeric" value={d.emi} placeholder={loan?.emiEstimated ? `~${Math.round(loan.emi)}` : ""} onChange={e => setDraft(a, "emi", e.target.value)} /></label>
            </div>
            {growing && <p className="debt-warn">⚠️ This EMI doesn’t cover the monthly interest, so the balance keeps growing. Pay more than the minimum on this one first.</p>}
            {loan?.emiEstimated && !growing && <p className="debt-hint">EMI not entered: the plan assumes about {money(loan.emi)}/month.</p>}
            <div className="debt-actions">
              {changed && <button type="button" className="button button-primary" disabled={saving} onClick={() => void saveLoan(a.id)}>Save</button>}
              <button type="button" className="text-link" onClick={() => void markClosed(a.id, a.name)}>🎉 I closed this loan</button>
              <button type="button" className="icon-button" aria-label={`Remove ${a.name}`} onClick={() => void removeLoan(a.id)}><Trash2 size={15} /></button>
            </div>
          </li>;
        })}</ul>}

        {closed.length > 0 && <div className="debt-trophies"><strong>🏆 Closed loans · +{XP_PER_LOAN} XP each</strong>{closed.map(a => <span key={a.id}>{EMOJI[a.category] ?? "🧾"} {a.name}<button type="button" aria-label={`Remove ${a.name} from the list`} onClick={() => void removeLoan(a.id)}>×</button></span>)}</div>}
      </section>

      {plan && plan.loans.length > 0 && <>
        {/* 2. Where you stand */}
        <section className="debt-stats">
          <article><span>Total owed</span><strong>{money(plan.totalDebt)}</strong><small>{plan.loans.length} loan{plan.loans.length === 1 ? "" : "s"}</small></article>
          <article className={emiShare !== null && emiShare > 40 ? "bad" : emiShare !== null && emiShare > 30 ? "warn" : ""}><span>EMIs every month</span><strong>{money(plan.totalEmi)}</strong><small>{emiShare !== null ? `${Math.round(emiShare)}% of take-home${emiShare > 40 ? ": too high, banks see 40%+ as stretched" : emiShare > 30 ? ": on the high side" : ": comfortable"}` : ""}</small></article>
          <article><span>Debt-free today</span><strong>{plan.baseline.debtFreeMonth === null ? "Never" : monthFromNow(plan.baseline.debtFreeMonth)}</strong><small>{plan.baseline.debtFreeMonth === null ? "an EMI doesn’t cover its interest" : `just paying EMIs · ${money(plan.baseline.interest)} interest to go`}</small></article>
        </section>

        {/* 3. The plan */}
        <section className="debt-card debt-planner">
          <h2>Your faster way out</h2>
          <div className="debt-controls">
            <label className="debt-extra"><span>Extra I can pay each month</span><input inputMode="numeric" value={extra} placeholder="0" onChange={e => setExtra(e.target.value)} /></label>
            <div className="debt-chips">{extraChips.map(v => <button key={v} type="button" className={`preset-chip${num(extra) === v ? " on" : ""}`} onClick={() => setExtra(v ? String(v) : "")}>{v ? `+${money(v)}` : "Nothing extra"}</button>)}
              {state.cutPlan?.monthly_total ? <button type="button" className={`preset-chip${num(extra) === Math.round(state.cutPlan.monthly_total) ? " on" : ""}`} onClick={() => setExtra(String(Math.round(state.cutPlan!.monthly_total)))}>✂️ My Save-more pledge</button> : <Link href="/save-more" className="preset-chip">✂️ Find extra money</Link>}</div>
          </div>
          <div className="debt-toggle" role="group" aria-label="Which loan first">
            <button type="button" aria-pressed={strategy === "avalanche"} className={strategy === "avalanche" ? "on" : ""} onClick={() => setStrategy("avalanche")}><b>🏔️ Costliest first</b><small>Highest interest first. Saves the most money.</small></button>
            <button type="button" aria-pressed={strategy === "snowball"} className={strategy === "snowball" ? "on" : ""} onClick={() => setStrategy("snowball")}><b>⛄ Smallest first</b><small>Quick wins that keep you going.</small></button>
          </div>
          <div className="debt-toggle" role="group" aria-label="Which loans to prepay">
            <button type="button" aria-pressed={scope === "costly"} className={scope === "costly" ? "on" : ""} onClick={() => setScope("costly")}><b>Costly loans only</b><small>Prepay loans above {state.plan.expected_return}% (your expected return). Invest the rest. Usually best for FIRE.</small></button>
            <button type="button" aria-pressed={scope === "all"} className={scope === "all" ? "on" : ""} onClick={() => setScope("all")}><b>Every loan</b><small>Be fully debt-free sooner, for peace of mind.</small></button>
          </div>

          {num(extra) > 0 || plan.order.length > 0 ? <>
            <div className="debt-result">
              <article className="big"><span>Debt-free by</span><strong>{plan.plan.debtFreeMonth === null ? "50+ years" : plan.plan.debtFreeMonth === 0 ? "Now" : monthFromNow(plan.plan.debtFreeMonth)}</strong>
                <small>{plan.monthsSooner && plan.monthsSooner > 0 ? `${durationLabel(plan.monthsSooner)} sooner` : scope === "costly" && plan.order.length < plan.loans.length ? "cheap loans run their normal course" : "same as now"}</small></article>
              <article><span>Interest saved</span><strong>{money(plan.interestSaved)}</strong><small>vs just paying EMIs</small></article>
              <article><span>FIRE date</span><strong>{plan.fireMonthsSooner === null ? "—" : plan.fireMonthsSooner > 0 ? `${durationLabel(plan.fireMonthsSooner)} sooner` : plan.fireMonthsSooner < 0 ? `${durationLabel(-plan.fireMonthsSooner)} later` : "No change"}</strong><small>{plan.plan.fireMonth !== null ? `around ${monthFromNow(plan.plan.fireMonth)}` : "beyond 50 years at today’s pace"}</small></article>
            </div>
            {plan.fireMonthsSooner !== null && plan.fireMonthsSooner < 0 && <p className="debt-hint">💡 Prepaying cheap loans slightly delays FIRE, because investing is expected to earn more than they cost. Choose “Costly loans only” for the fastest FIRE, or keep it for peace of mind. Both are fine choices.</p>}

            <ol className="debt-road">{plan.plan.payoffs.map((p, i) => {
              const loan = plan.loans.find(l => l.id === p.id)!;
              const base = plan.baseline.payoffs.find(b => b.id === p.id)?.month ?? null;
              const target = plan.order.findIndex(l => l.id === p.id);
              return <li key={p.id} className={target === 0 ? "now" : ""}>
                <span className="debt-step">{i + 1}</span>
                <div><strong>{EMOJI[loan.category] ?? "🧾"} {loan.name}</strong>
                  <small>{target === 0 ? `Send the extra ${num(extra) ? money(num(extra)) : "money"} here first. ` : target > 0 ? "Next: gets the freed EMIs and extra. " : "Pay the normal EMI. "}{p.month === null ? "Not closing within 50 years." : `Closed ${monthFromNow(p.month)}${base !== null && base > p.month ? ` (instead of ${monthFromNow(base)})` : ""}.`}</small></div>
                <span className="debt-rate">{loan.rate}%</span>
              </li>;
            })}</ol>
            <p className="debt-hint">🔁 When a loan closes, its EMI isn’t spent: it rolls into the next loan, then into your investments once you’re debt-free. The money going out each month stays the same, it just works harder.</p>
          </> : <p className="debt-hint">🎉 None of your loans costs more than your expected {state.plan.expected_return}% return, so the plan is simple: keep paying the EMIs and invest any extra money. Pick “Every loan” if you’d like to be fully debt-free sooner.</p>}
        </section>

        <section className="debt-card debt-rules">
          <h2>📚 Rules from the money books</h2>
          <ul>
            <li><b>Assets feed you, liabilities eat you</b> (Rich Dad Poor Dad). Every EMI is money working for the bank, not for you.</li>
            <li><b>Never carry a credit-card balance.</b> At 36–42% a year, no investment beats paying it off.</li>
            <li><b>Don’t borrow for things that lose value.</b> Cars, gadgets and holidays on EMI cost far more than the price tag.</li>
            <li><b>Keep an emergency fund while you prepay.</b> Without one, the next surprise goes back on a card (The Psychology of Money: room for error).</li>
            <li><b>A home loan can be fine.</b> At ~8.5%, with tax benefits, many people keep the EMI and invest the extra. Prepay if being debt-free gives you peace of mind.</li>
          </ul>
          <p className="journey-note">Illustration only: fixed rates and simple monthly interest. Ask your lender about prepayment charges before you prepay. Educational, not financial advice.</p>
        </section>
      </>}
    </>}
  </main><Footer /></>;
}
