"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { LIFE_PRIORITIES, suggestedGoals, type SuggestedGoal } from "@/lib/lifePriorities";

const localKey = (userId: string) => `ff-life-priorities-${userId}`;

/** Saved priorities: the profile column when the migration is applied, this device otherwise. */
export async function loadPriorities(userId: string): Promise<string[] | null> {
  const supabase = createClient();
  if (supabase) {
    const { data, error } = await supabase.from("financial_profiles").select("life_priorities").eq("user_id", userId).maybeSingle();
    if (!error && data && Array.isArray(data.life_priorities) && data.life_priorities.length) return data.life_priorities as string[];
  }
  try { const v = JSON.parse(localStorage.getItem(localKey(userId)) ?? "null"); return Array.isArray(v) ? v : null; } catch { return null; }
}

async function savePriorities(userId: string, list: string[]) {
  try { localStorage.setItem(localKey(userId), JSON.stringify(list)); } catch { /* private mode */ }
  const supabase = createClient();
  if (!supabase) return;
  // If the column isn't there yet (migration 0042), the device copy above still works.
  await supabase.from("financial_profiles").update({ life_priorities: list, updated_at: new Date().toISOString() }).eq("user_id", userId);
}

/**
 * "What matters to you besides FIRE?" Pick a few; each turns into suggested side goals the person adds in one tap.
 */
export default function LifePriorities({ userId, currency, existingNames, money, onPick }: {
  userId: string; currency: "INR" | "AED" | "USD"; existingNames: string[]; money: (v: number) => string; onPick: (goal: SuggestedGoal) => void;
}) {
  const [saved, setSaved] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void loadPriorities(userId).then(list => {
      if (!active) return;
      setSaved(list); setPicked(list ?? []); setEditing(!list?.length); setLoaded(true);
      // Arrived from Home's "Tell us" (/goals#priorities): the section renders late, so scroll to it ourselves.
      if (window.location.hash === "#priorities" || window.location.hash === "#wishes") window.setTimeout(() => document.querySelector(window.location.hash)?.scrollIntoView({ behavior: "smooth", block: "start" }), 250);
    });
    return () => { active = false; };
  }, [userId]);

  if (!loaded) return null;
  const toggle = (id: string) => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const chosen = LIFE_PRIORITIES.filter(p => (saved ?? []).includes(p.id));
  const ideas = suggestedGoals(saved ?? [], currency, existingNames);

  if (editing) return <section className="life-pri" id="priorities">
    <p className="eyebrow">BESIDES FINANCIAL FREEDOM</p>
    <h2>What matters to you?</h2>
    <p className="life-pri-sub">Pick everything that fits. FIREpath will suggest a goal for each, with its own money, so your dreams and your FIRE plan grow side by side.</p>
    <div className="life-pri-grid">{LIFE_PRIORITIES.map(p => <button key={p.id} type="button" className={`life-pri-chip${picked.includes(p.id) ? " on" : ""}`} aria-pressed={picked.includes(p.id)} onClick={() => toggle(p.id)}>
      <span className="life-pri-emoji">{p.emoji}</span><b>{p.label}</b><small>{p.hint}</small>
    </button>)}</div>
    <div className="life-pri-actions">
      <button type="button" className="button button-primary" disabled={!picked.length} onClick={() => { void savePriorities(userId, picked); setSaved(picked); setEditing(false); }}>Show my goal ideas</button>
      {saved?.length ? <button type="button" className="text-link" onClick={() => { setPicked(saved); setEditing(false); }}>Cancel</button> : null}
    </div>
  </section>;

  return <section className="life-pri done" id="priorities">
    <div className="life-pri-head">
      <p><b>What matters to you:</b> {chosen.map(p => <span key={p.id} className="life-pri-tag">{p.emoji} {p.label}</span>)}</p>
      <button type="button" className="text-link" onClick={() => setEditing(true)}>Change</button>
    </div>
    {ideas.length > 0 && <div className="life-pri-ideas">{ideas.map(g => <div key={g.key} className="life-pri-idea">
      <div><b>{g.name}</b><small>{money(g.target)} in {g.years} yr{g.years === 1 ? "" : "s"}{g.monthly ? ` · set aside ${money(g.monthly)}/month` : ""}</small><em>{g.why}</em></div>
      <button type="button" className="button button-secondary" onClick={() => onPick(g)}>+ Add goal</button>
    </div>)}</div>}
    {chosen.map(p => <p key={p.id} className="life-pri-tip">{p.emoji} {p.tip}</p>)}
  </section>;
}
