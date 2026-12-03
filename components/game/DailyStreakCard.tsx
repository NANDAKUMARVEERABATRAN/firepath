import type { DailyStreak } from "@/lib/dailyStreak";

/** The daily habit: a flame, the last 7 days, and one clear action (today's 2-minute lesson). */
export default function DailyStreakCard({ streak }: { streak: DailyStreak }) {
  const { current, doneToday, atRisk, week, nextMilestone, best } = streak;
  const headline = doneToday
    ? current >= 2 ? `${current}-day streak! You’re on fire` : "Day 1 done. Come back tomorrow for day 2"
    : atRisk ? `Keep your ${current}-day streak alive` : best > 1 ? "Start a new streak today" : "Start your daily streak";
  const sub = doneToday
    ? nextMilestone ? `${nextMilestone - current} more day${nextMilestone - current === 1 ? "" : "s"} to your ${nextMilestone}-day badge.` : "Legendary consistency."
    : "One 2-minute book lesson a day keeps the flame burning.";
  return <section className={`streak-card${doneToday ? " safe" : atRisk ? " risk" : ""}`} aria-label={`Daily learning streak: ${current} days`}>
    <div className={`streak-flame${doneToday ? " lit" : ""}`} aria-hidden="true"><span>🔥</span><b>{current}</b></div>
    <div className="streak-copy">
      <strong>{headline}</strong>
      <small>{sub}{best > current && best > 1 ? ` Best: ${best} days.` : ""}</small>
      <ol className="streak-week" aria-label="Last 7 days">
        {week.map(day => <li key={day.key} className={`${day.done ? "done" : ""}${day.today ? " today" : ""}`} title={day.key}><i>{day.done ? "✓" : ""}</i><span>{day.label}</span></li>)}
      </ol>
    </div>
    {!doneToday && <a href="#lesson" className="button button-primary streak-cta">Today’s lesson · 2 min</a>}
  </section>;
}
