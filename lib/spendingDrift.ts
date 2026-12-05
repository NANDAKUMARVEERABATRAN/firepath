/**
 * Spending drift: your FIRE number uses Profile's "usual spending", but what you actually log each month can drift
 * away from it. When your last real months average clearly more or less, suggest updating the usual number.
 *
 * Like for like: usual spending and a logged month's spending both leave out investing and loan EMIs (EMIs have
 * their own box, and loans usually end before retirement), the same way auto-fill and the FIRE score use them.
 */
export type DriftCheckin = { month_start: string; expenses: number; auto_filled: boolean };

export type SpendingDrift = {
  usual: number;           // Profile monthly spending today
  average: number;         // average logged spending (no EMIs, no investing), rounded to ₹100
  months: string[];        // month_start of the months used, newest first
  direction: "up" | "down";
  currentFire: number;     // FIRE number with today's usual spending
  newFire: number;         // FIRE number if usual spending becomes the average
};

export const DRIFT_MIN_MONTHS = 2;
export const DRIFT_MIN_PCT = 10;     // ignore small wobbles
export const DRIFT_MIN_AMOUNT = 1000; // and tiny amounts

const fireNumber = (monthly: number, withdrawalRate: number) => (withdrawalRate > 0 ? (monthly * 12) / (withdrawalRate / 100) : 0);

/**
 * checkins: newest first (as loaded). Auto-filled months only copy Profile, so they never count.
 * Skipped when a planned retirement spending is set: the FIRE number doesn't use usual spending then.
 */
export function spendingDrift(opts: { checkins: DriftCheckin[]; usual: number; withdrawalRate: number; retirementExpenses?: number | null }): SpendingDrift | null {
  const { checkins, usual, withdrawalRate, retirementExpenses } = opts;
  if (retirementExpenses != null && retirementExpenses > 0) return null;
  if (!(usual > 0) || !(withdrawalRate > 0)) return null;
  const real = checkins.filter(c => !c.auto_filled && c.expenses > 0).slice(0, 3);
  if (real.length < DRIFT_MIN_MONTHS) return null;
  const average = Math.round(real.reduce((t, c) => t + c.expenses, 0) / real.length / 100) * 100;
  const gap = Math.abs(average - usual);
  if (gap < DRIFT_MIN_AMOUNT || (gap / usual) * 100 < DRIFT_MIN_PCT) return null;
  return {
    usual, average, months: real.map(c => c.month_start),
    direction: average > usual ? "up" : "down",
    currentFire: fireNumber(usual, withdrawalRate), newFire: fireNumber(average, withdrawalRate),
  };
}

/** "Keep" is remembered until a newer month is logged, then we look again. */
export const driftDismissKey = (userId: string) => `ff-spending-drift-${userId}`;
export const isDriftDismissed = (stored: string | null, drift: SpendingDrift) => stored === drift.months[0];
