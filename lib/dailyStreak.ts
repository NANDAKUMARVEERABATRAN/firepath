/**
 * Daily learning streak: consecutive days with at least one book lesson done (lesson_completions.completed_at).
 * The streak stays alive until the end of today, so "yesterday" still counts while today's lesson is open.
 * Days use the person's local calendar.
 */

export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365] as const;
/** XP for the best streak ever reached (5 XP a day, max 100 days), so a broken streak never takes XP away. */
export const STREAK_XP_PER_DAY = 5;
export const STREAK_XP_CAP_DAYS = 100;

export const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const addDays = (date: Date, days: number) => { const d = new Date(date); d.setDate(d.getDate() + days); return d; };

export type DailyStreak = {
  current: number; // days in a row, ending today or yesterday
  best: number;
  doneToday: boolean;
  atRisk: boolean; // a streak of 1+ that ends today unless a lesson is done
  week: { key: string; label: string; done: boolean; today: boolean }[]; // the last 7 days, oldest first
  nextMilestone: number | null;
};

export function getDailyStreak(completedAt: (string | null | undefined)[], now = new Date()): DailyStreak {
  const days = new Set(completedAt.filter((v): v is string => Boolean(v)).map(v => dayKey(new Date(v))));
  const today = dayKey(now);
  const doneToday = days.has(today);

  let current = 0;
  let cursor = doneToday ? now : addDays(now, -1);
  while (days.has(dayKey(cursor)) && current < 5000) { current += 1; cursor = addDays(cursor, -1); }

  // Best run ever.
  let best = 0, run = 0, prev: string | null = null;
  for (const key of [...days].sort()) {
    const [y, m, d] = key.split("-").map(Number);
    const yesterday = dayKey(addDays(new Date(y, m - 1, d), -1));
    run = prev === yesterday ? run + 1 : 1;
    best = Math.max(best, run);
    prev = key;
  }

  const letters = ["S", "M", "T", "W", "T", "F", "S"];
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(now, i - 6);
    const key = dayKey(date);
    return { key, label: letters[date.getDay()], done: days.has(key), today: key === today };
  });

  return { current, best: Math.max(best, current), doneToday, atRisk: current > 0 && !doneToday, week, nextMilestone: STREAK_MILESTONES.find(m => m > current) ?? null };
}

/** The milestone just reached when today's lesson brought the streak to `current` (for a celebration), else null. */
export const milestoneReached = (current: number) => (STREAK_MILESTONES as readonly number[]).includes(current) ? current : null;

export const streakXp = (best: number) => Math.min(STREAK_XP_CAP_DAYS, Math.max(0, best)) * STREAK_XP_PER_DAY;
