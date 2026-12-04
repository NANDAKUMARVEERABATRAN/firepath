"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Flame, Trophy } from "lucide-react";

const HIDE_KEY = "ff-hide-amounts";

export type BalanceCardProps = {
  netWorth: number;
  firePortfolio: number;
  fireTarget: number;
  fireProgress: number; // %
  fireAge: number | null;
  yearsToFire: number | null;
  streak: number;
  rankName: string;
  rankNumber: number;
  xp: number;
  money: (value: number) => string;
  onRankClick?: () => void;
};

/** Banking-app style balance card: one big number, eye toggle to hide amounts, the FIRE bar underneath. */
export default function BalanceCard(p: BalanceCardProps) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(window.localStorage.getItem(HIDE_KEY) === "1"); } catch { /* storage unavailable */ } }, []);
  const toggle = () => setHidden(h => { try { window.localStorage.setItem(HIDE_KEY, h ? "0" : "1"); } catch { /* storage unavailable */ } return !h; });
  const show = (value: number) => (hidden ? "••••••" : p.money(value));
  const progress = Math.max(0, Math.min(100, p.fireProgress));

  return <section className="bal-card" aria-label="Your money at a glance">
    <div className="bal-top">
      <div>
        <span className="bal-label">Net worth</span>
        <strong className="bal-amount">{show(p.netWorth)}</strong>
      </div>
      <button type="button" className="bal-eye" onClick={toggle} aria-pressed={hidden} aria-label={hidden ? "Show amounts" : "Hide amounts"}>{hidden ? <Eye size={18} /> : <EyeOff size={18} />}</button>
    </div>

    <div className="bal-fire">
      <div className="bal-fire-row"><span>FIRE portfolio <b>{show(p.firePortfolio)}</b></span><span><b>{p.fireProgress.toFixed(1)}%</b> of {show(p.fireTarget)}</span></div>
      <div className="bal-bar" role="progressbar" aria-label="FIRE progress" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress}%` }} /></div>
    </div>

    <div className="bal-stats">
      <div><span>Free around</span><strong>{p.yearsToFire === 0 ? "Now!" : p.fireAge ? `Age ${p.fireAge}` : "60+ yrs"}</strong>{p.yearsToFire ? <small>{p.yearsToFire.toFixed(1)} yrs</small> : null}</div>
      <div><span>Streak</span><strong><Flame size={15} /> {p.streak} mo</strong><small>investing</small></div>
      <button type="button" onClick={p.onRankClick}><span>Rank {p.rankNumber}</span><strong className="bal-rank"><Trophy size={14} /> {p.rankName}</strong><small>{p.xp.toLocaleString("en-IN")} XP</small></button>
    </div>
  </section>;
}
