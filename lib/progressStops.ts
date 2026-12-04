import type { Snapshot } from "./progress.ts";

/** Milestone stops on the road to FIRE, as a share of the FIRE number. Reached stops are rewards (gold). */
export const FREEDOM_STOPS = [
  { percent: 10, label: "First 10%", emoji: "🌱" },
  { percent: 25, label: "Quarter way", emoji: "🚀" },
  { percent: 50, label: "Halfway", emoji: "⛰️" },
  { percent: 75, label: "Home stretch", emoji: "🔥" },
  { percent: 100, label: "Free!", emoji: "🏆" },
] as const;

export type FreedomStop = (typeof FREEDOM_STOPS)[number];

/** The next stop still ahead, or null once the FIRE number is reached. */
export const nextStop = (progress: number): FreedomStop | null => FREEDOM_STOPS.find(s => progress < s.percent) ?? null;

/**
 * The month each stop was first crossed (index into the sorted snapshots).
 * Stops already passed in the very first snapshot are not "crossed" on the chart — there is no month to celebrate.
 */
export function crossedStops(snapshots: Pick<Snapshot, "fire_progress">[]): (FreedomStop & { index: number })[] {
  const out: (FreedomStop & { index: number })[] = [];
  if (snapshots.length < 2) return out;
  for (const stop of FREEDOM_STOPS) {
    if (snapshots[0].fire_progress >= stop.percent) continue;
    const index = snapshots.findIndex((s, i) => i > 0 && s.fire_progress >= stop.percent && snapshots[i - 1].fire_progress < stop.percent);
    if (index > 0) out.push({ ...stop, index });
  }
  return out;
}
