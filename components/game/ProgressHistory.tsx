"use client";

import { useEffect, useId, useMemo, useState, type CSSProperties, type MouseEvent } from "react";
import { TrendingUp } from "lucide-react";
import { formatCountryMoney, countryFromCurrency, shortCountryMoney } from "@/lib/country";
import { getProgressSummary, type Snapshot } from "@/lib/progress";
import { FREEDOM_STOPS, crossedStops, nextStop } from "@/lib/progressStops";

const SH = 78, SPAD = { top: 8, bottom: 8 }; // month-by-month strip
const UP = "#159b72", DOWN = "#d64545", GOLD = "#e0a100";
const monthLabel = (month: string, long = false) => new Date(`${month}T12:00:00`).toLocaleDateString("en-IN", { month: "short", year: long ? "numeric" : "2-digit" });

/** Your FIRE portfolio over time vs your FIRE number — the line that makes leaving feel like a loss. */
export default function ProgressHistory({ snapshots }: { snapshots: Snapshot[] }) {
  const [hover, setHover] = useState<number | null>(null);
  // Drawn at the real container width so labels stay readable on phones.
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setW(Math.max(280, Math.min(960, Math.round(entry.contentRect.width)))));
    observer.observe(box);
    return () => observer.disconnect();
  }, [box]);
  const narrow = W < 480;
  const H = narrow ? 200 : 230;
  const PAD = { top: 16, right: 12, bottom: 30, left: narrow ? 54 : 64 };
  const gradientId = `ph-fill-${useId().replace(/:/g, "")}`;
  const code = countryFromCurrency(snapshots[snapshots.length - 1]?.currency);
  const money = (value: number) => formatCountryMoney(value, code);
  const compact = (value: number) => shortCountryMoney(value, code); // same money words as everywhere
  const summary = useMemo(() => getProgressSummary(snapshots), [snapshots]);
  const crossings = useMemo(() => crossedStops(snapshots), [snapshots]);

  const chart = useMemo(() => {
    if (snapshots.length < 2) return null;
    const portfolios = snapshots.map(s => s.fire_portfolio);
    const pMax = Math.max(1, ...portfolios), pMin = Math.min(...portfolios);
    const tMax = Math.max(...snapshots.map(s => s.fire_target));
    const target = snapshots[snapshots.length - 1].fire_target;
    // If the FIRE number is far above today's portfolio, zoom in on the portfolio so real growth is visible
    // (the target is then shown as a label, not squashed into the chart). Lines may use a non-zero baseline.
    const targetInView = tMax <= pMax * 1.6;
    const top = (targetInView ? Math.max(pMax, tMax) : pMax) * 1.08;
    const bottom = targetInView ? 0 : Math.max(0, pMin - (pMax - pMin) * 0.6 - pMax * 0.02);
    const x = (i: number) => PAD.left + (i / (snapshots.length - 1)) * (W - PAD.left - PAD.right);
    const y = (v: number) => PAD.top + (1 - (v - bottom) / (top - bottom)) * (H - PAD.top - PAD.bottom);
    const line = (key: "fire_portfolio" | "fire_target") => snapshots.map((s, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(s[key]).toFixed(1)}`).join(" ");
    const floorY = H - PAD.bottom;
    const area = `${line("fire_portfolio")} L${x(snapshots.length - 1).toFixed(1)},${floorY} L${x(0).toFixed(1)},${floorY} Z`;
    const ticks = [0, 0.5, 1].map(f => bottom + f * (top / 1.08 - bottom));
    // Milestone lines (share of today's FIRE number) that fall inside the visible range.
    const latestY = y(snapshots[snapshots.length - 1].fire_portfolio);
    let lastLabelY = Infinity;
    const stopLines = (target > 0 ? FREEDOM_STOPS.filter(s => s.percent < 100).map(s => ({ ...s, value: (target * s.percent) / 100 })).filter(s => s.value > bottom && s.value < top) : [])
      .map(s => {
        const labelY = y(s.value) - 5;
        // Hide a label that would sit on the latest point / its value, or on the label below it.
        const showLabel = Math.abs(labelY - latestY) > 22 && lastLabelY - labelY > 14;
        if (showLabel) lastLabelY = labelY;
        return { ...s, showLabel };
      });

    // Month-by-month change in the FIRE portfolio (bars hang below zero in a down month).
    const changes = snapshots.map((s, i) => (i ? s.fire_portfolio - snapshots[i - 1].fire_portfolio : 0));
    const posMax = Math.max(0, ...changes), negMax = Math.max(0, ...changes.map(c => -c));
    const span = posMax + negMax || 1;
    const innerS = SH - SPAD.top - SPAD.bottom;
    const zeroY = SPAD.top + (posMax / span) * innerS;
    const sy = (v: number) => zeroY - (v / span) * innerS;
    const barW = Math.max(4, Math.min(18, ((W - PAD.left - PAD.right) / (snapshots.length - 1)) * 0.5));
    return { x, y, portfolio: line("fire_portfolio"), target: targetInView ? line("fire_target") : null, area, ticks, targetInView, stopLines, changes, zeroY, sy, barW, posMax, negMax };
  }, [snapshots, W, H, PAD.left, PAD.right, PAD.top, PAD.bottom]);

  const latest = snapshots[snapshots.length - 1];
  if (!latest) return null;
  const progress = Math.max(0, latest.fire_progress);
  const next = nextStop(progress);
  const toNext = next ? Math.max(0, (latest.fire_target * next.percent) / 100 - latest.fire_portfolio) : 0;
  const pickHover = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width * W;
    const i = Math.round((px - PAD.left) / (W - PAD.left - PAD.right) * (snapshots.length - 1));
    setHover(Math.max(0, Math.min(snapshots.length - 1, i)));
  };
  const reachedAt = (i: number) => crossings.filter(c => c.index === i);

  return (
    <section className="progress-history">
      <div className="progress-history-head">
        <div><p className="eyebrow"><TrendingUp size={14} /> YOUR PROGRESS OVER TIME</p><h2>{summary.months > 0 ? `${summary.progressGain >= 0 ? "+" : ""}${summary.progressGain.toFixed(1)}% closer to freedom since ${monthLabel(summary.since!, true)}` : "Your freedom line starts today"}</h2></div>
        {summary.months > 0 && <div className="progress-history-stats">
          <span><b>{summary.portfolioGain >= 0 ? "+" : "−"}{money(Math.abs(summary.portfolioGain))}</b> FIRE portfolio</span>
          <span><b>{summary.netWorthGain >= 0 ? "+" : "−"}{money(Math.abs(summary.netWorthGain))}</b> net worth</span>
        </div>}
      </div>

      {/* Freedom meter: the whole road to FIRE with milestone stops. Reached stops turn gold. */}
      <div className="freedom-meter" role="img" aria-label={`${progress.toFixed(1)}% of your FIRE number.${next ? ` Next stop: ${next.label} at ${next.percent}%.` : " You have reached your FIRE number."}`}>
        <div className="fm-track"><i className="fm-fill" style={{ width: `${Math.min(100, progress)}%` }} /><b className="fm-pin" style={{ "--p": `${Math.min(100, progress)}%` } as CSSProperties}>{progress.toFixed(1)}%</b></div>
        <ol className="fm-stops">{FREEDOM_STOPS.map(s => <li key={s.percent} className={progress >= s.percent ? "reached" : next?.percent === s.percent ? "next" : ""} style={{ left: `${s.percent}%` }}><span className="fm-dot">{progress >= s.percent ? "★" : ""}</span><small>{s.label}</small></li>)}</ol>
        <p className="fm-caption">{next ? <>Next stop: <b>{next.emoji} {next.label}</b> ({next.percent}% of your FIRE number){toNext > 0 ? <> · <b>{money(toNext)}</b> to go</> : null}</> : <><b>🏆 You reached your FIRE number.</b> Work is now optional.</>}</p>
      </div>

      {!chart ? (
        <div className="progress-history-empty">
          <strong>{latest.fire_progress.toFixed(1)}% of your FIRE number · {money(latest.fire_portfolio)}</strong>
          <span>This is your first point. Every month you open FIREpath we save another one — come back next month to see your line start climbing. 📈</span>
        </div>
      ) : <>
        <div className="chart-legend" aria-hidden="true">
          <span><i className="key-portfolio" />Your FIRE portfolio</span>
          {chart.targetInView && <span><i className="key-target" />FIRE number (target)</span>}
          {chart.stopLines.length > 0 && <span><i className="key-stop" />Milestone stops</span>}
          {crossings.length > 0 && <span><i className="key-star">★</i>Milestone reached</span>}
          {!chart.targetInView && <span className="target-pill">🎯 FIRE number {money(latest.fire_target)} · {latest.fire_progress.toFixed(1)}% there — zoomed in so you can see your climb</span>}
        </div>
        <div className="progress-chart-wrap" ref={setBox} onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="progress-chart" role="img" aria-label={`FIRE portfolio grew from ${money(snapshots[0].fire_portfolio)} to ${money(latest.fire_portfolio)} between ${monthLabel(snapshots[0].month_start, true)} and ${monthLabel(latest.month_start, true)}.`} onMouseMove={pickHover}>
            <defs><linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={UP} stopOpacity={0.32} /><stop offset="100%" stopColor={UP} stopOpacity={0.02} /></linearGradient></defs>
            {chart.ticks.map(t => <g key={t}><line x1={PAD.left} x2={W - PAD.right} y1={chart.y(t)} y2={chart.y(t)} className="grid" /><text x={PAD.left - 8} y={chart.y(t) + 4} textAnchor="end" className="tick">{compact(t)}</text></g>)}
            {chart.stopLines.map(s => <g key={s.percent}><line x1={PAD.left} x2={W - PAD.right} y1={chart.y(s.value)} y2={chart.y(s.value)} className="stop-line" />{s.showLabel && <text x={W - PAD.right} y={chart.y(s.value) - 5} textAnchor="end" className="stop-label">{s.emoji} {s.percent}%{narrow ? "" : ` · ${s.label}`}</text>}</g>)}
            <path d={chart.area} fill={`url(#${gradientId})`} />
            {chart.target && <><path d={chart.target} className="target" /><text x={PAD.left + 6} y={chart.y(latest.fire_target) - 6} className="stop-label target-label">🏆 FIRE number · Free!</text></>}
            <path d={chart.portfolio} className="portfolio" />
            {snapshots.map((s, i) => i < snapshots.length - 1 && <circle key={s.month_start} cx={chart.x(i)} cy={chart.y(s.fire_portfolio)} r={hover === i ? 6 : 4} className="dot" />)}
            {crossings.map(c => <text key={`star-${c.percent}`} x={chart.x(c.index)} y={chart.y(snapshots[c.index].fire_portfolio) - 10} textAnchor="middle" className="star">★</text>)}
            <circle cx={chart.x(snapshots.length - 1)} cy={chart.y(latest.fire_portfolio)} r={12} className="halo" />
            <circle cx={chart.x(snapshots.length - 1)} cy={chart.y(latest.fire_portfolio)} r={hover === snapshots.length - 1 ? 7 : 6} className="dot latest" />
            <text x={chart.x(snapshots.length - 1) - 14} y={chart.y(latest.fire_portfolio) + (chart.y(latest.fire_portfolio) < PAD.top + 24 ? 20 : -12)} textAnchor="end" className="direct">{compact(latest.fire_portfolio)}</text>
            <text x={PAD.left} y={H - 8} className="tick">{monthLabel(snapshots[0].month_start)}</text>
            <text x={W - PAD.right} y={H - 8} textAnchor="end" className="tick">{monthLabel(latest.month_start)}</text>
            {hover !== null && <line x1={chart.x(hover)} x2={chart.x(hover)} y1={PAD.top} y2={H - PAD.bottom} className="crosshair" />}
          </svg>
          <p className="strip-title">Month by month: how much your FIRE portfolio moved <span><i style={{ background: UP }} />up</span><span><i style={{ background: DOWN }} />down</span></p>
          <svg viewBox={`0 0 ${W} ${SH}`} width={W} height={SH} className="progress-chart progress-strip" role="img" aria-label="Columns: change in your FIRE portfolio each month, up above the line, down below it." onMouseMove={pickHover}>
            <line x1={PAD.left} x2={W - PAD.right} y1={chart.zeroY} y2={chart.zeroY} className="zero" />
            {chart.posMax > 0 && <text x={PAD.left - 8} y={SPAD.top + 8} textAnchor="end" className="tick">+{compact(chart.posMax)}</text>}
            {chart.negMax > 0 && <text x={PAD.left - 8} y={SH - SPAD.bottom} textAnchor="end" className="tick">−{compact(chart.negMax)}</text>}
            {chart.changes.map((c, i) => {
              if (!i || !c) return null;
              const yTop = c > 0 ? chart.sy(c) : chart.zeroY, h = Math.max(2, Math.abs(chart.sy(c) - chart.zeroY));
              return <rect key={snapshots[i].month_start} x={chart.x(i) - chart.barW / 2} y={c > 0 ? yTop : chart.zeroY} width={chart.barW} height={h} rx={3} fill={c > 0 ? UP : DOWN} opacity={hover === null || hover === i ? 1 : 0.45} />;
            })}
            {hover !== null && <line x1={chart.x(hover)} x2={chart.x(hover)} y1={0} y2={SH} className="crosshair" />}
          </svg>
          {hover !== null && <div className="chart-tooltip" style={{ left: `${Math.min(80, Math.max(20, (chart.x(hover) / W) * 100))}%` }}>
            <strong>{monthLabel(snapshots[hover].month_start, true)}</strong>
            <span><i className="key-portfolio" />FIRE portfolio <b>{money(snapshots[hover].fire_portfolio)}</b></span>
            {hover > 0 && <span>{chart.changes[hover] >= 0 ? "▲ Up" : "▼ Down"} this month <b>{money(Math.abs(chart.changes[hover]))}</b></span>}
            <span><i className="key-target" />FIRE number <b>{money(snapshots[hover].fire_target)}</b></span>
            <span>Progress <b>{snapshots[hover].fire_progress.toFixed(1)}%</b> · Score <b>{snapshots[hover].fire_score}</b></span>
            {reachedAt(hover).map(c => <span key={c.percent} className="tip-reward">★ Reached {c.label} ({c.percent}%)</span>)}
          </div>}
        </div>
        <details className="chart-table"><summary>View as table</summary>
          <div className="chart-table-scroll"><table><thead><tr><th>Month</th><th>FIRE portfolio</th><th>Change</th><th>FIRE number</th><th>Progress</th><th>Net worth</th></tr></thead>
            <tbody>{snapshots.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => <tr key={s.month_start}><td>{monthLabel(s.month_start, true)}</td><td>{money(s.fire_portfolio)}</td><td>{i ? `${chart.changes[i] >= 0 ? "+" : "−"}${money(Math.abs(chart.changes[i]))}` : "—"}</td><td>{money(s.fire_target)}</td><td>{s.fire_progress.toFixed(1)}%{reachedAt(i).length ? " ★" : ""}</td><td>{money(s.net_worth)}</td></tr>)}</tbody></table></div>
        </details>
      </>}
    </section>
  );
}
