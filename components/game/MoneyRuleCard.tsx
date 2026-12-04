"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { saveMoneyRule } from "@/lib/moneyRuleStore";
import { MONEY_RULES, ruleById, ruleProgress, suggestRule, XP_PER_KEPT_MONTH, type MonthFacts } from "@/lib/moneyRule";

type Props = {
  userId: string;
  ruleId: string | null;
  checkins: MonthFacts[];
  savingsRate: number | null;
  investing: boolean;
  onChange: (id: string) => void;
};

const monthShort = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString("en-IN", { month: "short" });

/** "My money rule": pick one book principle, then see every month checked against it and the rule level up. */
export default function MoneyRuleCard({ userId, ruleId, checkins, savingsRate, investing, onChange }: Props) {
  const rule = ruleById(ruleId);
  const [picking, setPicking] = useState(!rule);
  const [saving, setSaving] = useState<string | null>(null);
  const suggested = suggestRule(savingsRate, investing);

  async function choose(id: string) {
    const supabase = createClient();
    setSaving(id);
    if (supabase) await saveMoneyRule(supabase, userId, id);
    setSaving(null); setPicking(false);
    onChange(id);
  }

  if (picking || !rule) return <section className="rule-card rule-pick" aria-label="Choose your money rule">
    <p className="eyebrow">📜 MY MONEY RULE</p>
    <h2>Pick one rule from the money books to live by</h2>
    <p className="rule-sub">Every month you log is checked against it. Keep it and your rule levels up: 🌿 Seedling → 🥉 Bronze → 🥈 Silver → 🥇 Gold → 💎 Diamond. +{XP_PER_KEPT_MONTH} XP for each month kept.</p>
    <div className="rule-options">{MONEY_RULES.map(r => {
      const preview = ruleProgress(r, checkins);
      return <button key={r.id} type="button" className={`rule-option${r.id === suggested.id ? " suggested" : ""}${r.id === ruleId ? " current" : ""}`} onClick={() => void choose(r.id)} disabled={saving !== null}>
        {r.id === suggested.id && <em>Suggested for you</em>}
        <span className="rule-emoji">{r.emoji}</span>
        <strong>{r.title}</strong>
        <small className="rule-book">{r.book}</small>
        <span className="rule-test">{r.test}</span>
        {preview.months.length > 0 && <span className="rule-preview">You kept it {preview.kept} of {preview.months.length} logged month{preview.months.length === 1 ? "" : "s"}</span>}
        {saving === r.id && <span className="rule-preview">Saving…</span>}
      </button>;
    })}</div>
    {rule && <button type="button" className="text-link" onClick={() => setPicking(false)}>Keep “{rule.title}”</button>}
    <p className="rule-legal">Short summaries in our own words of ideas associated with each book. FIREpath isn’t affiliated with the authors or publishers.</p>
  </section>;

  const p = ruleProgress(rule, checkins);
  const last = p.months.slice(-6);
  const latest = p.months.at(-1);
  const thisMonth = new Date(); const thisKey = `${thisMonth.getFullYear()}-${String(thisMonth.getMonth() + 1).padStart(2, "0")}-01`;
  const loggedNow = latest?.month_start === thisKey;
  const span = p.next ? p.next.min - p.level.min : 1;
  const into = p.next ? (p.kept - p.level.min) / span : 1;

  return <section className={`rule-card rule-${p.level.name.toLowerCase().replace(/\s+/g, "-")}`} aria-label={`My money rule: ${rule.title}`}>
    <div className="rule-top">
      <span className="rule-emoji big">{rule.emoji}</span>
      <div>
        <p className="eyebrow">📜 MY MONEY RULE · {rule.book.toUpperCase()}</p>
        <h2>{rule.title}</h2>
        <p className="rule-sub">{rule.idea}</p>
      </div>
      <span className="rule-level" title={`${p.kept} month${p.kept === 1 ? "" : "s"} kept`}><b>{p.level.emoji}</b>{p.level.name}</span>
    </div>
    <div className="rule-status">
      <strong>{loggedNow ? (latest!.kept ? "✅ Kept this month" : "❌ Not kept this month") : "⏳ This month: not logged yet"}</strong>
      <span>{loggedNow ? latest!.detail : `The test: ${rule.test.toLowerCase()}.`}</span>
    </div>
    {last.length > 0 && <ol className="rule-months" aria-label="Recent months">{last.map(m => <li key={m.month_start} className={m.kept ? "kept" : "missed"} title={m.detail}><i>{m.kept ? "✓" : "✗"}</i><span>{monthShort(m.month_start)}</span></li>)}</ol>}
    <div className="rule-progress">
      <div className="rule-bar"><span style={{ width: `${Math.max(4, Math.min(100, into * 100))}%` }} /></div>
      <small>{p.next ? `${p.toNext} more kept month${p.toNext === 1 ? "" : "s"} to ${p.next.emoji} ${p.next.name}` : "Highest level. You live this rule."}{p.streak >= 2 ? ` · 🔥 ${p.streak} in a row` : ""}</small>
    </div>
    <div className="rule-actions">
      {!loggedNow && <Link href="/month" className="button button-primary">Log this month</Link>}
      <button type="button" className="text-link" onClick={() => setPicking(true)}>Change rule</button>
    </div>
  </section>;
}
