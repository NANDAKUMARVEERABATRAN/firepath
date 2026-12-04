/**
 * Weekly learning streak: weeks in a row (Monday–Sunday) with at least one book lesson done (lesson_completions.completed_at).
 * One lesson a week is the habit; the streak stays alive until this week ends, so last week still counts while
 * this week's lesson is open. Weeks use the person's local calendar.
 */

export const STREAK_MILESTONES = [2, 4, 8, 13, 26, 52] as const;
/** XP for the best streak ever reached (10 XP a week, max 52 weeks), so a broken streak never takes XP away. */
export const STREAK_XP_PER_WEEK = 10;
export const STREAK_XP_CAP_WEEKS = 52;

export const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const addDays = (date: Date, days: number) => { const d = new Date(date); d.setDate(d.getDate() + days); return d; };
/** The Monday that starts the week containing `date` (local time, midnight). */
export const weekStart = (date: Date) => { const d = new Date(date.getFullYear(), date.getMonth(), date.getDate()); return addDays(d, -((d.getDay() + 6) % 7)); };
export const weekKey = (date: Date) => dayKey(weekStart(date));

export type LearningStreak = {
  current: number; // weeks in a row, ending this week or last week
  best: number;
  doneThisWeek: boolean;
  atRisk: boolean; // a streak of 1+ that ends this week unless a lesson is done
  daysLeft: number; // days left in this week, today included (Sunday = 1)
  weeks: { key: string; label: string; done: boolean; current: boolean }[]; // the last 8 weeks, oldest first
  nextMilestone: number | null;
};

export function getLearningStreak(completedAt: (string | null | undefined)[], now = new Date()): LearningStreak {
  const weeks = new Set(completedAt.filter((v): v is string => Boolean(v)).map(v => weekKey(new Date(v))));
  const thisWeek = weekStart(now);
  const doneThisWeek = weeks.has(dayKey(thisWeek));

  let current = 0;
  let cursor = doneThisWeek ? thisWeek : addDays(thisWeek, -7);
  while (weeks.has(dayKey(cursor)) && current < 1000) { current += 1; cursor = addDays(cursor, -7); }

  // Best run ever.
  let best = 0, run = 0, prev: string | null = null;
  for (const key of [...weeks].sort()) {
    const [y, m, d] = key.split("-").map(Number);
    run = prev === dayKey(addDays(new Date(y, m - 1, d), -7)) ? run + 1 : 1;
    best = Math.max(best, run);
    prev = key;
  }

  const recent = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(thisWeek, (i - 7) * 7);
    const key = dayKey(start);
    return { key, label: i === 7 ? "Now" : start.toLocaleDateString("en-IN", { day: "numeric", month: "short" }), done: weeks.has(key), current: i === 7 };
  });

  return {
    current, best: Math.max(best, current), doneThisWeek, atRisk: current > 0 && !doneThisWeek,
    daysLeft: 7 - ((now.getDay() + 6) % 7), weeks: recent, nextMilestone: STREAK_MILESTONES.find(m => m > current) ?? null,
  };
}

/** The milestone just reached when this week's lesson brought the streak to `current` (for a celebration), else null. */
export const milestoneReached = (current: number) => (STREAK_MILESTONES as readonly number[]).includes(current) ? current : null;

export const streakXp = (best: number) => Math.min(STREAK_XP_CAP_WEEKS, Math.max(0, best)) * STREAK_XP_PER_WEEK;
