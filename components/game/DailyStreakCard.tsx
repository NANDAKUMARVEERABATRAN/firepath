import type { LearningStreak } from "@/lib/learningStreak";

/** The weekly habit: a flame, the last 8 weeks, and one clear action (this week's 2-minute lesson). */
export default function DailyStreakCard({ streak }: { streak: LearningStreak }) {
  const { current, doneThisWeek, atRisk, weeks, nextMilestone, best, daysLeft } = streak;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const headline = doneThisWeek
    ? current >= 2 ? `${current}-week streak! You’re on fire` : "Week 1 done. Come back next week for week 2"
    : atRisk ? `Keep your ${current}-week streak alive` : best > 1 ? "Start a new streak this week" : "Start your weekly learning streak";
  const sub = doneThisWeek
    ? nextMilestone ? `${plural(nextMilestone - current, "more week")} to your ${nextMilestone}-week badge.` : "A full year of weekly learning. Legendary."
    : `One 2-minute book lesson a week keeps the flame burning. ${daysLeft === 1 ? "Last day this week!" : `${plural(daysLeft, "day")} left this week.`}`;
  return <section className={`streak-card${doneThisWeek ? " safe" : atRisk ? " risk" : ""}`} aria-label={`Weekly learning streak: ${current} weeks`}>
    <div className={`streak-flame${doneThisWeek ? " lit" : ""}`} aria-hidden="true"><span>🔥</span><b>{current}</b></div>
    <div className="streak-copy">
      <strong>{headline}</strong>
      <small>{sub}{best > current && best > 1 ? ` Best: ${best} weeks.` : ""}</small>
      <ol className="streak-week" aria-label="Last 8 weeks">
        {weeks.map(week => <li key={week.key} className={`${week.done ? "done" : ""}${week.current ? " today" : ""}`} title={`Week of ${week.key}`}><i>{week.done ? "✓" : ""}</i><span>{week.label}</span></li>)}
      </ol>
    </div>
    {!doneThisWeek && <a href="#lesson" className="button button-primary streak-cta">This week’s lesson · 2 min</a>}
  </section>;
}
