"use client";

import { useState } from "react";
import { CheckCircle2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { monthsBetween, type Goal } from "@/lib/goals";
import { wishMonthly } from "@/lib/lifePriorities";

const monthsFromNow = (months: number) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + months); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; };
const WHEN = [3, 6, 12, 24];

/**
 * Wish list: things the person would love to buy. Each wish has a price and a month; FIREpath shows how much to put
 * aside each month to buy it in cash (stored as a "gadget / purchase" goal, kept apart from FIRE money).
 */
export default function WishList({ userId, currency, wishes, money, onAdded, onTopUp, onBought, onDelete }: {
  userId: string; currency: string; wishes: Goal[]; money: (v: number) => string;
  onAdded: (goal: Goal) => void; onTopUp: (goal: Goal, amount: number) => void; onBought: (goal: Goal) => void; onDelete: (goal: Goal) => void;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [months, setMonths] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [topUp, setTopUp] = useState<Record<string, string>>({});
  const priceN = Number(price) || 0;
  const perMonth = wishMonthly(priceN, months);
  const total = wishes.reduce((s, w) => s + w.monthly_contribution, 0);

  async function add() {
    const supabase = createClient();
    if (!supabase || !name.trim() || priceN <= 0) return;
    setBusy(true); setError("");
    const row = { user_id: userId, name: name.trim().slice(0, 80), category: "gadget", target_amount: priceN, target_date: monthsFromNow(months), saved_amount: 0, monthly_contribution: perMonth, expected_return: 4, inflation_rate: 0 };
    const { data, error: e } = await supabase.from("financial_goals").insert(row).select("id, name, category, target_amount, target_date, saved_amount, monthly_contribution, expected_return, inflation_rate, completed_at").single();
    setBusy(false);
    if (e) { setError(e.message); return; }
    onAdded({ ...data, target_amount: Number(data.target_amount), saved_amount: Number(data.saved_amount), monthly_contribution: Number(data.monthly_contribution), expected_return: Number(data.expected_return), inflation_rate: Number(data.inflation_rate) } as Goal);
    setName(""); setPrice("");
  }

  return <section className="wish-list" id="wishes">
    <div className="wish-head"><h2>🎁 Wish list</h2>{wishes.length > 0 && <span>{wishes.length} wish{wishes.length === 1 ? "" : "es"} · {money(total)}/month</span>}</div>
    <p className="wish-sub">Things you’d love to buy. Save for them first and pay in cash: no EMIs, no guilt, and your FIRE money stays untouched.</p>
    <div className="wish-add">
      <input placeholder="What do you wish for? e.g. iPhone, bike" value={name} maxLength={80} onChange={e => setName(e.target.value)} aria-label="Wish" />
      <input type="number" inputMode="numeric" min={0} placeholder={`Price (${currency})`} value={price} onChange={e => setPrice(e.target.value)} aria-label="Price" />
      <div className="wish-when" role="group" aria-label="Buy in">{WHEN.map(m => <button key={m} type="button" className={months === m ? "on" : ""} onClick={() => setMonths(m)}>{m < 12 ? `${m} mo` : `${m / 12} yr`}</button>)}</div>
      <button type="button" className="button button-primary" disabled={busy || !name.trim() || priceN <= 0} onClick={() => void add()}>{busy ? "Adding…" : "Add wish"}</button>
    </div>
    {priceN > 0 && <p className="wish-calc">Put aside <b>{money(perMonth)}/month</b> and it’s yours in {months} months.</p>}
    {error && <p className="import-warning">{error}</p>}
    {wishes.length > 0 && <ul className="wish-items">{wishes.map(w => {
      const pct = Math.min(100, (w.saved_amount / Math.max(1, w.target_amount)) * 100);
      const left = Math.max(0, monthsBetween(new Date(), w.target_date));
      const ready = w.saved_amount >= w.target_amount;
      return <li key={w.id}>
        <div className="wish-top"><b>{w.name}</b><span>{money(w.saved_amount)} of {money(w.target_amount)} · {ready ? "ready to buy 🎉" : `${left} mo left · ${money(wishMonthly(w.target_amount, Math.max(1, left), w.saved_amount))}/mo`}</span></div>
        <i className="wish-bar"><b style={{ width: `${Math.max(3, pct)}%` }} /></i>
        <div className="wish-actions">
          {!ready && <><input type="number" min={0} placeholder="Add money" value={topUp[w.id] ?? ""} onChange={e => setTopUp(t => ({ ...t, [w.id]: e.target.value }))} aria-label={`Add money to ${w.name}`} />
            <button type="button" className="button button-secondary" onClick={() => { const a = Number(topUp[w.id] || 0); if (a > 0) { onTopUp(w, a); setTopUp(t => ({ ...t, [w.id]: "" })); } }}>Add</button></>}
          {ready && <button type="button" className="button button-primary" onClick={() => onBought(w)}><CheckCircle2 size={15} /> Bought it</button>}
          <button type="button" className="icon-button" onClick={() => onDelete(w)} aria-label={`Remove ${w.name}`}><Trash2 size={15} /></button>
        </div>
      </li>;
    })}</ul>}
  </section>;
}
