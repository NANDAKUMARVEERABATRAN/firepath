"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Eye, EyeOff, Trophy } from "lucide-react";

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

/**
 * Banking-app style balance card. FIRE is the main goal, so the big number is the FIRE portfolio and its progress
 * to the FIRE number; net worth (often negative while a home loan runs) sits in the row below.
 */
export default function BalanceCard(p: BalanceCardProps) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(window.localStorage.getItem(HIDE_KEY) === "1"); } catch { /* storage unavailable */ } }, []);
  const toggle = () => setHidden(h => { try { window.localStorage.setItem(HIDE_KEY, h ? "0" : "1"); } catch { /* storage unavailable */ } return !h; });
  const show = (value: number) => (hidden ? "••••••" : p.money(value));
  const progress = Math.max(0, Math.min(100, p.fireProgress));

  return <section className="bal-card" aria-label="Your money at a glance">
    <div className="bal-top">
      <div>
        <span className="bal-label">Your FIRE portfolio</span>
        <strong className="bal-amount">{show(p.firePortfolio)}</strong>
      </div>
      <button type="button" className="bal-eye" onClick={toggle} aria-pressed={hidden} aria-label={hidden ? "Show amounts" : "Hide amounts"}>{hidden ? <Eye size={18} /> : <EyeOff size={18} />}</button>
    </div>

    <div className="bal-fire">
      <div className="bal-fire-row"><span><b>{p.fireProgress.toFixed(1)}%</b> of your {show(p.fireTarget)} FIRE number</span><Link href="/plan" className="bal-plan">My FIRE plan <ChevronRight size={14} /></Link></div>
      <div className="bal-bar" role="progressbar" aria-label="FIRE progress" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress}%` }} /></div>
    </div>

    <div className="bal-stats">
      <div><span>Free around</span><strong>{p.yearsToFire === 0 ? "Now!" : p.fireAge ? `Age ${p.fireAge}` : "60+ yrs"}</strong>{p.yearsToFire ? <small>{p.yearsToFire.toFixed(1)} yrs</small> : null}</div>
      <Link href="/accounts"><span>Net worth</span><strong>{show(p.netWorth)}</strong><small>own − owe</small></Link>
      <button type="button" onClick={p.onRankClick}><span>Rank {p.rankNumber}</span><strong className="bal-rank"><Trophy size={14} /> {p.rankName}</strong><small>{p.streak > 0 ? `🔥 ${p.streak}-mo streak · ` : ""}{p.xp.toLocaleString("en-IN")} XP</small></button>
    </div>
  </section>;
}
