"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, ShieldCheck, Trash2, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { analyzeGoal, type Goal } from "@/lib/goals";
import type { CountryCode } from "@/lib/country";
import { coverEstimate, MAX_DEPENDENTS, milestoneGoalName, milestonesFor, relationEmoji, relationLabel, type Dependent, type Milestone, type MilestoneKey, type Relation } from "@/lib/dependents";

type Props = {
  userId: string;
  country: CountryCode;
  goals: Goal[];
  loans: number;
  money: (value: number) => string;
  onGoalAdded: (goal: Goal) => void;
};

const MIGRATION_HINT = "Children & dependents need the latest database update (supabase/migrations/202612030039_dependents.sql).";
const GOAL_COLUMNS = "id, name, category, target_amount, target_date, saved_amount, monthly_contribution, expected_return, inflation_rate, completed_at";

/**
 * Optional: plan side goals for children and parents. Hidden behind a switch; nothing changes until it's turned on.
 * These goals have their own money and never change the FIRE number.
 */
export default function DependentsPlanner({ userId, country, goals, loans, money, onGoalAdded }: Props) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [deps, setDeps] = useState<Dependent[]>([]);
  const [goalLinks, setGoalLinks] = useState<{ id: string; dependent_id: string | null; category: string }[]>([]);
  const [profile, setProfile] = useState({ monthlyExpenses: 0, termCover: 0, hasDependents: false });
  const [draft, setDraft] = useState<{ name: string; relation: Relation; birth_year: string }>({ name: "", relation: "child", birth_year: "" });
  const [costs, setCosts] = useState<Record<string, string>>({}); // `${dependentId}:${key}` → today's cost being edited
  const [skipped, setSkipped] = useState<string[]>([]); // milestones the person chose not to plan (this visit)
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    void (async () => {
      const [p, d, g] = await Promise.all([
        supabase.from("financial_profiles").select("*").eq("user_id", userId).maybeSingle(),
        supabase.from("family_dependents").select("id, name, relation, birth_year").eq("user_id", userId).order("created_at"),
        supabase.from("financial_goals").select("id, dependent_id, category").eq("user_id", userId),
      ]);
      setEnabled(Boolean(p.data?.plan_dependents));
      setProfile({ monthlyExpenses: Number(p.data?.monthly_expenses ?? 0), termCover: p.data?.has_term_insurance ? Number(p.data?.term_cover_amount ?? 0) : 0, hasDependents: Boolean(p.data?.has_dependents) });
      if (!d.error) setDeps((d.data ?? []).map(row => ({ ...row, birth_year: row.birth_year === null ? null : Number(row.birth_year) })) as Dependent[]);
      if (!g.error) setGoalLinks((g.data ?? []) as typeof goalLinks);
    })();
  }, [userId]);

  async function setOn(on: boolean) {
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.from("financial_profiles").update({ plan_dependents: on }).eq("user_id", userId);
    setBusy(false);
    if (error) { setMessage(error.message.includes("plan_dependents") ? MIGRATION_HINT : error.message); return; }
    setEnabled(on);
  }

  async function addDependent() {
    const supabase = createClient();
    const name = draft.name.trim();
    const birth = draft.birth_year ? Number(draft.birth_year) : null;
    if (!supabase || !name) return;
    const thisYear = new Date().getFullYear();
    if (birth !== null && (birth < 1920 || birth > thisYear + 1)) { setMessage(`Enter a birth year between 1920 and ${thisYear + 1}.`); return; }
    setBusy(true); setMessage("");
    const { data, error } = await supabase.from("family_dependents").insert({ user_id: userId, name: name.slice(0, 40), relation: draft.relation, birth_year: birth }).select("id, name, relation, birth_year").single();
    if (error) { setBusy(false); setMessage(error.message.includes("family_dependents") ? MIGRATION_HINT : error.message); return; }
    setDeps(current => [...current, { ...data, birth_year: data.birth_year === null ? null : Number(data.birth_year) } as Dependent]);
    setDraft({ name: "", relation: draft.relation, birth_year: "" });
    // Children depend on your income: the FIRE score's protection check should then look at term cover.
    if (draft.relation === "child" && !profile.hasDependents) {
      const { error: flagError } = await supabase.from("financial_profiles").update({ has_dependents: true }).eq("user_id", userId);
      if (!flagError) { setProfile(p => ({ ...p, hasDependents: true })); setMessage("Added. Your profile now says your family depends on your income, so your FIRE score checks term cover too."); }
    }
    setBusy(false);
  }

  async function removeDependent(dep: Dependent) {
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.from("family_dependents").delete().eq("id", dep.id).eq("user_id", userId);
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setDeps(current => current.filter(d => d.id !== dep.id));
    setMessage(`${dep.name} removed. Their goals stay on your list.`);
  }

  async function addGoal(m: Milestone) {
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const row = { user_id: userId, name: milestoneGoalName(m), category: m.category, target_amount: m.futureCost, target_date: m.date, saved_amount: 0, monthly_contribution: 0, expected_return: m.returnRate, inflation_rate: 0, dependent_id: m.dependentId, updated_at: new Date().toISOString() };
    const { data, error } = await supabase.from("financial_goals").insert(row).select(GOAL_COLUMNS).single();
    setBusy(false);
    if (error) { setMessage(error.message.includes("dependent_id") ? MIGRATION_HINT : error.message); return; }
    setGoalLinks(current => [...current, { id: data.id, dependent_id: m.dependentId, category: m.category }]);
    onGoalAdded({ ...data, target_amount: Number(data.target_amount), saved_amount: Number(data.saved_amount), monthly_contribution: Number(data.monthly_contribution), expected_return: Number(data.expected_return), inflation_rate: Number(data.inflation_rate) } as Goal);
  }

  const milestones = useMemo(() => deps.flatMap(dep => {
    const edited: Partial<Record<MilestoneKey, number>> = {};
    for (const key of ["college", "wedding", "parent_health"] as MilestoneKey[]) { const v = costs[`${dep.id}:${key}`]; if (v !== undefined) edited[key] = Number(v || 0); }
    return milestonesFor(dep, country, new Date(), edited);
  }), [deps, country, costs]);
  // Only goals that still exist count (a goal deleted on this page frees its suggestion again).
  const planned = (m: Milestone) => goalLinks.some(g => g.dependent_id === m.dependentId && g.category === m.category && goals.some(goal => goal.id === g.id));

  // What the dependents' goals still need beyond what's saved, for the illustrative cover check.
  const depGoalIds = new Set(goalLinks.filter(g => g.dependent_id).map(g => g.id));
  const goalGaps = goals.filter(g => depGoalIds.has(g.id) && !g.completed_at).reduce((sum, g) => sum + Math.max(0, g.target_amount - g.saved_amount), 0);
  const hasChildren = deps.some(d => d.relation === "child");
  const cover = coverEstimate({ monthlyExpenses: profile.monthlyExpenses, loans, goalGaps, existingCover: profile.termCover });

  if (enabled === null) return null;
  if (!enabled) return <section className="dependents-off">
    <span>👨‍👩‍👧</span>
    <div><strong>Planning for children or parents? (optional)</strong><small>Add them to get suggested side goals: college and wedding for children, a health fund for parents. These are saved for separately and don’t change your FIRE number.</small></div>
    <button type="button" className="button button-light" disabled={busy} onClick={() => void setOn(true)}>Turn on</button>
    {message && <p className="profile-status">{message}</p>}
  </section>;

  return <section className="dependents-card">
    <div className="dependents-head">
      <h2><Users size={18} /> Children &amp; dependents</h2>
      <button type="button" className="text-link" disabled={busy} onClick={() => void setOn(false)}>Hide this section</button>
    </div>
    <p className="tm-hint">Side goals for the people you support. Each one has its own money, so your FIRE plan still covers your family’s day-to-day living, travel and health after work stops.</p>
    {message && <p className="profile-status" role="status">{message}</p>}

    {deps.length > 0 && <div className="dependents-list">{deps.map(dep => {
      const mine = milestones.filter(m => m.dependentId === dep.id);
      const age = dep.birth_year ? new Date().getFullYear() - dep.birth_year : null;
      return <article key={dep.id} className="dependent">
        <header><strong>{relationEmoji[dep.relation]} {dep.name}</strong><small>{relationLabel[dep.relation]}{age !== null ? ` · ${age <= 0 ? "under 1" : `age ${age}`}` : ""}</small><button type="button" className="icon-button" disabled={busy} onClick={() => void removeDependent(dep)} aria-label={`Remove ${dep.name}`}><Trash2 size={14} /></button></header>
        {mine.length === 0 && <p className="tm-hint">{dep.relation === "child" && dep.birth_year === null ? "Add a birth year to see college and wedding suggestions." : dep.relation === "other" ? "Add a custom goal for them with the button above." : "No upcoming milestones."}</p>}
        {mine.map(m => {
          const id = `${m.dependentId}:${m.key}`;
          if (skipped.includes(id)) return null;
          const done = planned(m);
          const sip = analyzeGoal({ id, name: "", category: m.category, target_amount: m.futureCost, target_date: m.date, saved_amount: 0, monthly_contribution: 0, expected_return: m.returnRate, inflation_rate: 0, completed_at: null }).requiredMonthly;
          return <div key={id} className={`milestone${done ? " done" : ""}`}>
            <div className="milestone-top"><strong>{m.emoji} {m.label}</strong><span>{m.year} · in {m.years} yr{m.years === 1 ? "" : "s"}</span></div>
            {done ? <small>✓ Planned. See it in your side goals below.</small> : <>
              <label className="milestone-cost">Cost today <input inputMode="numeric" value={costs[id] ?? String(m.todayCost)} onChange={e => setCosts(c => ({ ...c, [id]: e.target.value.replace(/[^0-9]/g, "") }))} aria-label={`${m.label} cost today`} /></label>
              <small>≈ <b>{money(m.futureCost)}</b> in {m.year} at {m.inflation}% a year ({m.key === "college" ? "education" : m.key === "parent_health" ? "medical" : "price"} inflation) · about <b>{money(sip)}/month</b> from today</small>
              <div className="milestone-actions"><button type="button" className="button button-primary" disabled={busy || m.futureCost <= 0} onClick={() => void addGoal(m)}><Plus size={14} /> Add as side goal</button><button type="button" className="text-link" onClick={() => setSkipped(s => [...s, id])}>Not needed</button></div>
            </>}
          </div>;
        })}
      </article>;
    })}</div>}

    {deps.length < MAX_DEPENDENTS && <div className="dependent-add">
      <select value={draft.relation} onChange={e => setDraft(d => ({ ...d, relation: e.target.value as Relation }))} aria-label="Relation">
        <option value="child">Child</option><option value="parent">Parent</option><option value="other">Other</option>
      </select>
      <input value={draft.name} maxLength={40} placeholder="Name" onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} aria-label="Name" />
      <input value={draft.birth_year} inputMode="numeric" maxLength={4} placeholder={draft.relation === "child" ? "Birth year" : "Birth year (optional)"} onChange={e => setDraft(d => ({ ...d, birth_year: e.target.value.replace(/[^0-9]/g, "") }))} aria-label="Birth year" />
      <button type="button" className="button button-light" disabled={busy || !draft.name.trim()} onClick={() => void addDependent()}><Plus size={14} /> Add</button>
    </div>}

    {hasChildren && profile.monthlyExpenses > 0 && <div className="cover-check">
      <strong><ShieldCheck size={16} /> If something happened to you</strong>
      <p>A family with children might want life cover of around <b>{money(cover.needed)}</b>: 10 years of family spending ({money(profile.monthlyExpenses * 120)}) + loans ({money(loans)}) + what the children’s goals still need ({money(goalGaps)}).{" "}
        {profile.termCover > 0 ? (cover.gap > 0 ? <>Your term cover is {money(profile.termCover)}, about <b>{money(cover.gap)} short</b> of this rough guide.</> : <>Your term cover of {money(profile.termCover)} meets this rough guide. ✓</>) : <>You haven’t added a term plan in your profile.</>}</p>
      <small>A rough educational guide, not insurance advice. Speak with a licensed adviser before buying cover.</small>
    </div>}
  </section>;
}
