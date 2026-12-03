import type { CountryCode } from "./country.ts";
import type { GoalCategory } from "./goals.ts";

/**
 * Children & dependents (optional — off until the person turns it on).
 * These are SIDE goals with their own money: they never change the FIRE number. FIRE pays for day-to-day living,
 * travel and health after work stops; a child's college or wedding is saved for separately.
 * For each child: college at 18 and (optionally) a wedding at 27; for each parent: a health emergency fund.
 * Costs are entered in today's money and grown with their own inflation (education and healthcare rise faster
 * than everyday prices), so the goal's target is the amount actually needed on the date.
 */

export type Relation = "child" | "parent" | "other";
export type Dependent = { id: string; name: string; relation: Relation; birth_year: number | null };
export const MAX_DEPENDENTS = 10;

export type MilestoneKey = "college" | "wedding" | "parent_health";
export type MilestoneDefaults = { todayCost: number; inflation: number; age?: number; inYears?: number; category: GoalCategory; label: string; emoji: string; returnRate: number };

/** Illustrative starting points per country; the person edits today's cost before adding a goal. */
export const MILESTONES: Record<CountryCode, Record<MilestoneKey, MilestoneDefaults>> = {
  IN: {
    college: { label: "College / higher studies", emoji: "🎓", category: "education", age: 18, todayCost: 2000000, inflation: 10, returnRate: 11 },
    wedding: { label: "Wedding", emoji: "💍", category: "wedding", age: 27, todayCost: 1200000, inflation: 6, returnRate: 11 },
    parent_health: { label: "Health emergency fund", emoji: "🩺", category: "parents", inYears: 3, todayCost: 500000, inflation: 12, returnRate: 7 },
  },
  AE: {
    college: { label: "University", emoji: "🎓", category: "education", age: 18, todayCost: 300000, inflation: 5, returnRate: 7 },
    wedding: { label: "Wedding", emoji: "💍", category: "wedding", age: 27, todayCost: 100000, inflation: 3, returnRate: 7 },
    parent_health: { label: "Health emergency fund", emoji: "🩺", category: "parents", inYears: 3, todayCost: 50000, inflation: 7, returnRate: 5 },
  },
};

export const futureCost = (todayCost: number, inflationPercent: number, years: number) => Math.round(Math.max(0, todayCost) * Math.pow(1 + inflationPercent / 100, Math.max(0, years)));

export type Milestone = { key: MilestoneKey; dependentId: string; name: string; label: string; emoji: string; category: GoalCategory; year: number; years: number; todayCost: number; inflation: number; futureCost: number; date: string; returnRate: number };

/** Milestones still ahead for this person. A child already past 18 gets no college goal; without a birth year, age-based milestones are skipped. */
export function milestonesFor(dep: Dependent, country: CountryCode, now = new Date(), costs: Partial<Record<MilestoneKey, number>> = {}): Milestone[] {
  const table = MILESTONES[country] ?? MILESTONES.IN;
  const year = now.getFullYear();
  const keys: MilestoneKey[] = dep.relation === "child" ? ["college", "wedding"] : dep.relation === "parent" ? ["parent_health"] : [];
  const result: Milestone[] = [];
  for (const key of keys) {
    const d = table[key];
    let atYear: number;
    if (d.age !== undefined) {
      if (dep.birth_year === null) continue;
      atYear = dep.birth_year + d.age;
      if (atYear <= year) continue; // already passed
    } else atYear = year + (d.inYears ?? 3);
    const years = atYear - year;
    const todayCost = costs[key] ?? d.todayCost;
    result.push({
      key, dependentId: dep.id, name: dep.name, label: d.label, emoji: d.emoji, category: d.category, year: atYear, years, todayCost,
      inflation: d.inflation, futureCost: futureCost(todayCost, d.inflation, years), date: `${atYear}-06-01`, returnRate: d.returnRate,
    });
  }
  return result;
}

/** Goal name used for a milestone, e.g. "Aarav’s college / higher studies". */
export const milestoneGoalName = (m: Pick<Milestone, "name" | "label">) => `${m.name}’s ${m.label.charAt(0).toLowerCase()}${m.label.slice(1)}`.slice(0, 80);

/**
 * Illustrative life cover a family with dependents might need: 10 years of spending, plus loans, plus what the
 * children's goals still need beyond what is saved for them. FIRE savings are deliberately not subtracted: they are
 * the family's living money, kept separate from side goals. Educational only (not insurance advice).
 */
export function coverEstimate(input: { monthlyExpenses: number; loans: number; goalGaps: number; existingCover: number }) {
  const needed = Math.max(0, Math.round(input.monthlyExpenses * 12 * 10 + input.loans + input.goalGaps));
  return { needed, gap: Math.max(0, needed - Math.max(0, input.existingCover)) };
}

export const relationLabel: Record<Relation, string> = { child: "Child", parent: "Parent", other: "Other dependent" };
export const relationEmoji: Record<Relation, string> = { child: "🧒", parent: "🧓", other: "🤝" };
