"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Copy, Eye, EyeOff, Home, LogOut, RefreshCw, Share2, Users } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { createClient } from "@/lib/supabase/client";
import { loadFinancialState, type FinancialState } from "@/lib/financialState";
import { shareFromState } from "@/lib/gameSummary";
import { countryFromCurrency, formatCountryMoney } from "@/lib/country";
import { monthStartOf } from "@/lib/progress";
import { FAMILY_FIRE_ENABLED, FAMILY_JOIN_KEY, familyMonths, familyPlan, familyStreak, loadHousehold, MAX_MEMBERS, privateShare, publishShare, type Household, type SpendingMode } from "@/lib/household";

const JOIN_ERRORS: Record<string, string> = {
  unknown_code: "That family code doesn’t exist. Check it with the person who sent it.",
  full: `That family already has ${MAX_MEMBERS} members.`,
  in_other_family: "You’re already in a family. Leave it first (at the bottom of this page) to join another.",
  not_signed_in: "Please sign in first.",
};
const MIGRATION_HINT = "Family FIRE needs the latest database update (supabase/migrations/202612030038_family_fire.sql).";

/** Family FIRE: one freedom number and date for the family, a shared monthly streak, and privacy per member. */
/** Family FIRE is switched off (see FAMILY_FIRE_ENABLED): old links go to Home instead. */
export default function FamilyPage() {
  return FAMILY_FIRE_ENABLED ? <FamilyPlanner /> : <GoHome />;
}

function GoHome() {
  useEffect(() => { window.location.replace("/journey"); }, []);
  return <><Header /><main className="invite-page container"><p className="profile-status">Taking you to your FIRE journey…</p></main><Footer /></>;
}

function FamilyPlanner() {
  const [state, setState] = useState<FinancialState | null>(null);
  const [family, setFamily] = useState<Household | null>(null);
  const [userId, setUserId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [refCode, setRefCode] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [pendingJoin, setPendingJoin] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !userId) return;
    setFamily(await loadHousehold(supabase, userId));
  }, [userId]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) { setLoading(false); return; }
    void (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) { setMessage("Sign in to plan with your family."); return; }
        const meta = session.user.user_metadata ?? {};
        setUserId(session.user.id);
        setFirstName(String(meta.full_name ?? meta.name ?? "").split(" ")[0].slice(0, 40));
        const [loaded, household, ref] = await Promise.all([
          loadFinancialState(supabase, session.user.id),
          loadHousehold(supabase, session.user.id),
          supabase.rpc("get_my_referral_code"),
        ]);
        setState(loaded); setFamily(household);
        if (!ref.error) setRefCode(ref.data as string);
        let code = new URLSearchParams(window.location.search).get("join");
        try { code = code ?? window.localStorage.getItem(FAMILY_JOIN_KEY); } catch { /* storage unavailable */ }
        if (code && /^[A-Za-z0-9]{8}$/.test(code) && (!household || household.invite_code !== code.toUpperCase())) setPendingJoin(code.toUpperCase());
        else { try { window.localStorage.removeItem(FAMILY_JOIN_KEY); } catch { /* storage unavailable */ } }
      } catch (e) { setMessage(e instanceof Error ? e.message : "Could not load your family."); }
      finally { setLoading(false); }
    })();
  }, []);

  // Publish my latest numbers whenever I open this page, so the family always sees fresh figures.
  const mine = family?.members.find(m => m.user_id === userId) ?? null;
  const shareAmounts = mine?.share_amounts !== false;
  useEffect(() => {
    if (!family || !state || !userId) return;
    const supabase = createClient();
    const share = shareFromState(state, shareAmounts, familyMonths(family.members));
    if (!supabase || !share) return;
    void publishShare(supabase, userId, family.id, share).then(() => {
      setFamily(current => current ? { ...current, members: current.members.map(m => m.user_id === userId ? { ...m, data: privateShare(share), updated_at: new Date().toISOString() } : m) } : current);
    });
  }, [family?.id, state, userId, shareAmounts]);

  async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T | null> {
    const supabase = createClient();
    if (!supabase) return null;
    setBusy(true); setMessage("");
    const { data, error } = await supabase.rpc(name, args);
    setBusy(false);
    if (error) { setMessage(error.message.includes("function") || error.message.includes("relation") ? MIGRATION_HINT : error.message); return null; }
    return data as T;
  }

  async function start() { if (await rpc("create_household", { my_name: firstName })) await refresh(); }
  async function join(code: string) {
    const result = await rpc<string>("join_household", { code, my_name: firstName });
    if (!result) return;
    if (result === "ok" || result === "already_member") {
      try { window.localStorage.removeItem(FAMILY_JOIN_KEY); } catch { /* storage unavailable */ }
      setPendingJoin(null); setMessage("🎉 You’ve joined the family plan!"); await refresh();
    } else setMessage(JOIN_ERRORS[result] ?? "Could not join that family.");
  }
  async function setMode(mode: SpendingMode) { if (await rpc("update_household", { mode })) setFamily(f => f ? { ...f, spending_mode: mode } : f); }
  async function newCode() { const h = await rpc<{ invite_code: string }>("update_household", { new_code: true }); if (h) setFamily(f => f ? { ...f, invite_code: h.invite_code } : f); }
  async function leave() { await rpc("leave_household"); setConfirmLeave(false); setFamily(null); setMessage("You left the family plan. Your own plan is unchanged."); }
  async function toggleAmounts() {
    const supabase = createClient();
    if (!supabase || !family) return;
    setBusy(true);
    const { error } = await supabase.from("household_members").update({ share_amounts: !shareAmounts }).eq("user_id", userId);
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setFamily(f => f ? { ...f, members: f.members.map(m => m.user_id === userId ? { ...m, share_amounts: !shareAmounts } : m) } : f);
  }

  const code = countryFromCurrency(state?.profile?.currency);
  const money = (value: number) => formatCountryMoney(value, code);
  const plan = useMemo(() => (family ? familyPlan(family.members, family.spending_mode) : null), [family]);
  const streak = family ? familyStreak(family.members) : 0;
  const month = monthStartOf();
  const site = typeof window !== "undefined" ? (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin) : "";
  const inviteLink = family ? `${site}/family?join=${family.invite_code}${refCode ? `&ref=${refCode}` : ""}` : "";
  const inviteText = `Let’s plan our family’s financial freedom together on FIREpath: one family freedom number, our freedom year, and a monthly streak we keep together. Join our family plan: ${inviteLink}`;
  const waiting = family?.members.filter(m => !(m.data?.loggedMonths ?? []).includes(month)) ?? [];
  const nudgeText = `I’ve logged this month in FIREpath. Your turn, so we keep our family streak going! ${site}/month`;

  async function share(text: string) {
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }
  async function copy() {
    try { await navigator.clipboard.writeText(inviteLink); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setMessage("Copy didn’t work. Press and hold the link to copy it."); }
  }

  return <><Header /><main className="invite-page family-page container">
    <div className="profile-heading"><p className="eyebrow"><Users size={14} /> FAMILY FIRE</p><h1>Financial freedom, planned as a family.</h1><p>Most families plan freedom together. Combine your progress into one family freedom number and date, and keep a monthly streak you all share.</p></div>
    {message && <p className="profile-status" role="status">{message}</p>}

    {loading ? <p className="profile-status">Loading your family…</p> : !userId ? null : <>
      {pendingJoin && <section className="invite-card family-join">
        <span>YOU’VE BEEN INVITED</span>
        <strong>Join family plan {pendingJoin}?</strong>
        <small>They’ll see your progress (and amounts, unless you switch that off below). You’ll never see each other’s individual logs or portfolio items.</small>
        <div className="account-actions"><button type="button" className="button button-primary" disabled={busy} onClick={() => void join(pendingJoin)}>{busy ? "Joining…" : "Join our family plan"}</button><button type="button" className="text-link" onClick={() => { setPendingJoin(null); try { window.localStorage.removeItem(FAMILY_JOIN_KEY); } catch { /* storage unavailable */ } }}>Not now</button></div>
      </section>}

      {!family && !pendingJoin && <>
        <section className="invite-card">
          <span>START YOUR FAMILY PLAN</span>
          <strong>Invite your spouse, a parent or an earning adult child (up to {MAX_MEMBERS} people).</strong>
          <small>Each person keeps their own private plan. The family page adds them up.</small>
          <button type="button" className="button button-primary invite-share" disabled={busy} onClick={() => void start()}><Home size={16} /> {busy ? "Creating…" : "Start our family plan"}</button>
        </section>
        <section className="invite-card">
          <span>HAVE A FAMILY CODE?</span>
          <div className="invite-link"><input className="family-code-input" value={joinCode} maxLength={8} placeholder="8-letter code" onChange={e => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} aria-label="Family code" /><button type="button" className="button button-light" disabled={busy || joinCode.length !== 8} onClick={() => void join(joinCode)}>Join</button></div>
        </section>
      </>}

      {family && plan && <>
        <section className="family-hero">
          {plan.ready ? <>
            <p className="eyebrow">YOUR FAMILY FREEDOM</p>
            <strong className="family-year">{plan.yearsToFire === null ? "60+ years" : plan.yearsToFire === 0 ? "Free today! 🎉" : `${plan.fireYear}`}</strong>
            <p>{plan.yearsToFire ? `About ${plan.yearsToFire.toFixed(1)} years together, at today’s pace.` : ""}{plan.fastestAlone !== null && plan.yearsToFire !== null && plan.fastestAlone - plan.yearsToFire >= 0.5 ? ` That’s ${(plan.fastestAlone - plan.yearsToFire).toFixed(1)} years sooner than the fastest of you on your own.` : ""}</p>
            <div className="score-track"><span style={{ width: `${plan.progress}%` }} /></div>
            <div className="family-numbers">
              <div><span>Family FIRE number</span><strong>{money(plan.fireTarget)}</strong><small>{money(plan.targetExpenses)}/month × 12 ÷ withdrawal rate</small></div>
              <div><span>Invested for FIRE</span><strong>{money(plan.portfolio)}</strong><small>{plan.progress.toFixed(1)}% of the way</small></div>
              <div><span>Investing together</span><strong>{money(plan.investing)}/mo</strong><small>incl. invested bonuses</small></div>
              <div><span>Family net worth</span><strong>{money(plan.netWorth)}</strong><small>everything owned minus loans</small></div>
            </div>
          </> : <>
            <p className="eyebrow">YOUR FAMILY FREEDOM</p>
            <strong className="family-year">{family.members.length < 2 ? "Invite your family" : "Almost there"}</strong>
            <p>{family.members.length < 2 ? "Send the invite link below. Your family number and freedom year appear as soon as someone joins." : `${plan.missing.join(" & ")} ${plan.missing.length === 1 ? "shares" : "share"} progress only, or hasn’t opened FIREpath since joining. The family freedom year needs everyone’s amounts. Progress, streaks and XP still work.`}</p>
          </>}
        </section>

        {family.members.length >= 2 && <section className="tm-card family-mode">
          <h2>How did you enter your spending?</h2>
          <div className="pause-choices">
            <button type="button" className={`qn-choice${family.spending_mode === "family" ? " selected" : ""}`} aria-pressed={family.spending_mode === "family"} disabled={busy} onClick={() => void setMode("family")}>🏠 One family budget: the same family spending is in our profiles</button>
            <button type="button" className={`qn-choice${family.spending_mode === "separate" ? " selected" : ""}`} aria-pressed={family.spending_mode === "separate"} disabled={busy} onClick={() => void setMode("separate")}>👥 Each of us entered only our own share</button>
          </div>
          <p className="tm-hint">{family.spending_mode === "family" ? "We use the largest spending figure among you, so the family budget isn’t counted twice." : "We add everyone’s spending together."} The family plan uses the most careful withdrawal rate and return among your plans.</p>
        </section>}

        <section className="tm-card">
          <div className="month-checklist-head"><h2>{streak ? `🔥 ${streak}-month family streak` : "Family streak"}</h2><span>+50 XP each for every month you all log</span></div>
          {family.members.length < 2 ? <p className="tm-hint">Your family streak starts once someone joins.</p> : waiting.length === 0
            ? <p className="tm-hint">Everyone has logged {new Date().toLocaleDateString("en-IN", { month: "long" })}. 🎉</p>
            : <p className="tm-hint">Still to log {new Date().toLocaleDateString("en-IN", { month: "long" })}: <b>{waiting.map(m => (m.user_id === userId ? "you" : m.display_name || "a member")).join(", ")}</b>.{" "}
              {waiting.some(m => m.user_id === userId) ? <Link href="/month">Log your month →</Link> : <button type="button" className="text-link" onClick={() => void share(nudgeText)}>Send a friendly nudge on WhatsApp</button>}</p>}
          <div className="family-members">{family.members.map(m => {
            const d = m.data, me = m.user_id === userId;
            return <article key={m.user_id} className={me ? "me" : ""}>
              <header><strong>{me ? `${m.display_name || "You"} (you)` : m.display_name || "Family member"}</strong>{(d?.loggedMonths ?? []).includes(month) ? <em>✓ logged</em> : <em className="todo">not logged yet</em>}</header>
              {d ? <>
                <p>{d.rank} · {d.xp.toLocaleString("en-IN")} XP · score {d.score}/100</p>
                <p>{d.fireProgress.toFixed(1)}% to their own FIRE number{d.yearsToFire !== null ? ` · ${d.yearsToFire === 0 ? "free now" : `~${d.yearsToFire} yrs alone`}` : ""}{d.streak ? ` · ${d.streak}-month investing streak` : ""}</p>
                {d.amounts && d.portfolio !== undefined ? <small>{money(d.portfolio)} invested for FIRE · {money(d.investing ?? 0)}/month</small> : <small><EyeOff size={12} /> Shares progress only</small>}
              </> : <small>Hasn’t opened FIREpath since joining.</small>}
            </article>;
          })}</div>
        </section>

        {family.members.length < MAX_MEMBERS && <section className="invite-card">
          <span>INVITE YOUR FAMILY ({family.members.length}/{MAX_MEMBERS})</span>
          <div className="invite-link"><code>{inviteLink}</code><button type="button" className="icon-button" onClick={() => void copy()} aria-label="Copy link"><Copy size={16} /></button></div>
          {copied && <small className="invite-copied">Copied ✓</small>}
          <button type="button" className="button button-primary invite-share" onClick={() => void share(inviteText)}><Share2 size={16} /> Share on WhatsApp or anywhere</button>
          <small>New to FIREpath? Your link also gives them a longer free trial. Family code: <b>{family.invite_code}</b> · <button type="button" className="text-link" disabled={busy} onClick={() => void newCode()}><RefreshCw size={12} /> new code</button></small>
        </section>}

        <section className="tm-card family-privacy">
          <h2>{shareAmounts ? <Eye size={16} /> : <EyeOff size={16} />} What your family sees</h2>
          <p className="tm-hint">Always: your rank, XP, FIRE score, progress %, streak and whether you logged this month. {shareAmounts ? "Also your totals: invested for FIRE, monthly investing, net worth and monthly spending. Never your individual items or logs." : "Your amounts are hidden. Without them the family freedom year can’t be worked out."}</p>
          <div className="account-actions">
            <button type="button" className="button button-light" disabled={busy} onClick={() => void toggleAmounts()}>{shareAmounts ? "Share progress only" : "Share my totals too"}</button>
            {!confirmLeave ? <button type="button" className="text-link account-cancel" onClick={() => setConfirmLeave(true)}><LogOut size={14} /> Leave family plan</button>
              : <><span className="tm-hint">Leave? Your own plan stays as it is.</span><button type="button" className="text-link account-cancel" disabled={busy} onClick={() => void leave()}>Yes, leave</button><button type="button" className="text-link" onClick={() => setConfirmLeave(false)}>Cancel</button></>}
          </div>
        </section>
        <p className="journey-note">Family figures add up what each member’s app reports and are refreshed whenever each person opens FIREpath. Illustrative only: not a guarantee or investment advice.</p>
      </>}
    </>}
  </main><Footer /></>;
}
