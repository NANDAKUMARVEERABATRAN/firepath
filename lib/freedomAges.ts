/**
 * Freedom at different ages: early freedom (30s–40s), early retirement (50s) or regular retirement (60).
 *
 * Everything is in TODAY's money, growing at the real return (return above inflation).
 * The FIRE number (yearly spending ÷ withdrawal rate) is the same at every age; what changes is
 * how much you need in money you can actually use when you stop:
 *  - Stop before EPF/NPS open (58/60): your own investments must pay for every year until they open
 *    (the "bridge"), and still leave enough that, together with EPF/NPS, you reach the FIRE number then.
 *  - Stop at 60: EPF/NPS are open, so they count toward the FIRE number straight away.
 * EPF/NPS contributions from salary stop when you stop working.
 */
export type LockedFund = { value: number; monthly: number; availableFromAge: number | null };

export type FreedomAgeInput = {
  age: number;
  monthlySpending: number;      // FIRE spending, today's money (no loan EMIs)
  withdrawalRate: number;       // %
  returnPercent: number;        // nominal, %
  inflationPercent: number;     // %
  accessible: number;           // money usable any time (FIRE portfolio), today
  monthlyInvesting: number;     // into accessible money, per month
  locked: LockedFund[];         // EPF, NPS, other funds that open at an age
  ages?: number[];
};

export type FreedomAgeRow = {
  age: number;
  stage: "early" | "early-retirement" | "retirement";
  years: number;                // from today
  fireNumber: number;           // spending × 12 ÷ withdrawal rate (today's money)
  needAccessible: number;       // your own investments needed on that birthday
  bridgeYears: number;          // years living only on your own investments before EPF/NPS open
  lockedThen: number;           // EPF/NPS value when they open (today's money)
  projected: number;            // your own investments on that birthday at today's pace
  onTrack: boolean;
  extraMonthly: number;         // more to invest each month from today to get there (0 if on track)
};

export const DEFAULT_FREEDOM_AGES = [35, 40, 45, 50, 55, 60];
const UNKNOWN_ACCESS_AGE = 60; // a locked fund with no access age is assumed to open at 60

export const realRate = (returnPercent: number, inflationPercent: number) => (1 + returnPercent / 100) / (1 + inflationPercent / 100) - 1;
const grow = (value: number, g: number, years: number) => value * Math.pow(1 + g, years);
/** Future value of a monthly amount after `years`, at real yearly rate g. */
const fvMonthly = (monthly: number, g: number, years: number) => {
  const m = Math.pow(1 + g, 1 / 12) - 1, n = Math.round(years * 12);
  return n <= 0 ? 0 : m === 0 ? monthly * n : monthly * (Math.pow(1 + m, n) - 1) / m;
};

export function stageOf(age: number): FreedomAgeRow["stage"] {
  return age >= 60 ? "retirement" : age >= 50 ? "early-retirement" : "early";
}

const finite = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

export function freedomAges(raw: FreedomAgeInput): FreedomAgeRow[] {
  // Missing or invalid numbers (e.g. a profile without EPF/NPS) count as 0 instead of turning every row into NaN.
  const input: FreedomAgeInput = {
    ...raw,
    age: finite(raw.age, 30), monthlySpending: finite(raw.monthlySpending), withdrawalRate: finite(raw.withdrawalRate),
    returnPercent: finite(raw.returnPercent), inflationPercent: finite(raw.inflationPercent),
    accessible: Math.max(0, finite(raw.accessible)), monthlyInvesting: Math.max(0, finite(raw.monthlyInvesting)),
    locked: raw.locked.map(f => ({ value: Math.max(0, finite(f.value)), monthly: Math.max(0, finite(f.monthly)), availableFromAge: typeof f.availableFromAge === "number" && Number.isFinite(f.availableFromAge) ? f.availableFromAge : null }))
      .filter(f => f.value > 0 || f.monthly > 0),
  };
  const g = realRate(input.returnPercent, input.inflationPercent);
  const yearly = Math.max(0, input.monthlySpending) * 12;
  const fireNumber = input.withdrawalRate > 0 ? yearly / (input.withdrawalRate / 100) : 0;
  const ages = (input.ages ?? DEFAULT_FREEDOM_AGES).filter(a => a > input.age);
  return ages.map(stopAge => {
    const years = stopAge - input.age;
    // Locked funds on the day you stop (contributions stop then), and the age each one opens.
    const funds = input.locked.map(f => ({ opens: Math.max(stopAge, f.availableFromAge ?? UNKNOWN_ACCESS_AGE), atStop: grow(f.value, g, years) + fvMonthly(f.monthly, g, years) }));
    const lastOpen = funds.length ? Math.max(...funds.map(f => f.opens)) : stopAge;
    const lockedThen = funds.reduce((s, f) => s + grow(f.atStop, g, lastOpen - stopAge), 0);

    // Smallest own-investment pot on the stop birthday that pays every year until the last fund opens
    // and then, with all funds, reaches the FIRE number.
    const enough = (pot: number) => {
      let balance = pot + funds.filter(f => f.opens === stopAge).reduce((s, f) => s + f.atStop, 0);
      for (let a = stopAge; a < lastOpen; a += 1) {
        balance -= yearly;                   // a year of living, taken at the start of the year
        if (balance < 0) return false;
        balance *= 1 + g;
        balance += funds.filter(f => f.opens === a + 1).reduce((s, f) => s + grow(f.atStop, g, a + 1 - stopAge), 0);
      }
      return balance >= fireNumber;
    };
    let low = 0, high = fireNumber + yearly * (lastOpen - stopAge + 1) + 1;
    if (fireNumber === 0) high = 0;
    for (let k = 0; k < 60 && high - low > 100; k += 1) { const mid = (low + high) / 2; if (enough(mid)) high = mid; else low = mid; }
    const needAccessible = Math.ceil(high / 10000) * 10000;

    const projected = grow(input.accessible, g, years) + fvMonthly(input.monthlyInvesting, g, years);
    const gap = needAccessible - projected;
    const perRupee = fvMonthly(1, g, years);
    return {
      age: stopAge, stage: stageOf(stopAge), years, fireNumber, needAccessible,
      bridgeYears: Math.max(0, lastOpen - stopAge), lockedThen, projected,
      onTrack: gap <= 0, extraMonthly: gap > 0 && perRupee > 0 ? Math.ceil(gap / perRupee / 500) * 500 : 0,
    };
  });
}
