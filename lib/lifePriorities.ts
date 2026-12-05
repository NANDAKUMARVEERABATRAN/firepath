/**
 * "What matters to you besides FIRE?" Asked once after sign-up (and any time on Goals).
 * Each answer turns into one or two suggested side goals with illustrative amounts the person edits,
 * so travel, giving, a house or a startup get their own money next to the main FIRE goal.
 */
import type { GoalCategory } from "./goals.ts";

export type PriorityId = "travel" | "giving" | "home" | "business" | "kids" | "parents" | "health" | "wishes";

export type SuggestedGoal = {
  key: string;
  name: string;
  category: GoalCategory;
  target: number;           // amount needed on the date (future cost), in the person's currency
  years: number;
  monthly?: number;         // a fixed monthly set-aside, when the goal is a running fund
  expectedReturn: number;
  why: string;
};

export type LifePriority = { id: PriorityId; emoji: string; label: string; hint: string; tip: string };

export const LIFE_PRIORITIES: LifePriority[] = [
  { id: "travel", emoji: "✈️", label: "Travel more", hint: "Trips every year, a big one now and then",
    tip: "A travel fund you top up monthly means trips are paid in cash, with no credit-card hangover and no dent in FIRE." },
  { id: "giving", emoji: "🤲", label: "Give and donate", hint: "Temple, charity, family, causes you care about",
    tip: "Decide your giving first, like an EMI to the world. Set a Donations limit on This month so giving is planned, not guilt-driven." },
  { id: "home", emoji: "🏠", label: "Buy or build a house", hint: "Down payment or construction",
    tip: "A bigger down payment means a smaller home loan, and every EMI rupee saved goes to freedom." },
  { id: "business", emoji: "🚀", label: "Start a business", hint: "Now, or after financial independence",
    tip: "Keep a separate seed fund. Once FIRE covers your living costs, the business can take risks without risking your family’s basics." },
  { id: "kids", emoji: "🎓", label: "Kids’ education", hint: "School, college, studies abroad",
    tip: "Education costs rise faster than prices in general. Start early and let time do the heavy lifting." },
  { id: "parents", emoji: "🤝", label: "Care for parents", hint: "Health, support, their comfort",
    tip: "A parents’ care fund together with their health insurance keeps a hospital bill from becoming a loan." },
  { id: "health", emoji: "🩺", label: "Health and fitness", hint: "A medical fund on top of insurance",
    tip: "Set aside a fixed amount monthly; what you don’t spend stays invested for the big bill insurance won’t fully cover." },
  { id: "wishes", emoji: "🎁", label: "Things I’d love to buy", hint: "Phone, bike, laptop, jewellery…",
    tip: "Put wishes on your Wish list with a price and a date. Saving first and buying in cash feels better than EMIs." },
];

type Amounts = Record<PriorityId, SuggestedGoal[]>;

const INDIA: Amounts = {
  travel: [{ key: "travel-yearly", name: "Yearly travel fund", category: "travel", target: 150000, years: 1, monthly: 12500, expectedReturn: 6, why: "One good trip a year, paid in cash." },
    { key: "travel-big", name: "Big trip abroad", category: "travel", target: 500000, years: 3, expectedReturn: 8, why: "A bigger trip every few years." }],
  giving: [{ key: "giving-yearly", name: "Giving fund", category: "other", target: 60000, years: 1, monthly: 5000, expectedReturn: 6, why: "Planned giving: temple, charity or a cause you care about." }],
  home: [{ key: "home-down", name: "Home down payment", category: "home", target: 2000000, years: 5, expectedReturn: 9, why: "20% down keeps the home loan and its EMI smaller." }],
  business: [{ key: "business-seed", name: "Startup / business seed fund", category: "other", target: 2500000, years: 8, expectedReturn: 10, why: "Your own capital to start something after (or alongside) financial independence." }],
  kids: [{ key: "kids-college", name: "Kids’ college / higher studies", category: "education", target: 9000000, years: 15, expectedReturn: 11, why: "Education costs roughly double every 7–9 years." }],
  parents: [{ key: "parents-care", name: "Parents’ care fund", category: "parents", target: 500000, years: 4, monthly: 10000, expectedReturn: 7, why: "With their health insurance, covers a hospital stay without a loan." }],
  health: [{ key: "health-medical", name: "Medical fund (on top of health insurance)", category: "other", target: 500000, years: 5, monthly: 10000, expectedReturn: 7, why: "Spend what you need each month; the rest stays invested for big bills." }],
  wishes: [],
};

const UAE: Amounts = {
  travel: [{ key: "travel-yearly", name: "Yearly travel fund", category: "travel", target: 20000, years: 1, monthly: 1700, expectedReturn: 4, why: "One good trip a year, paid in cash." },
    { key: "travel-big", name: "Big family trip", category: "travel", target: 50000, years: 3, expectedReturn: 5, why: "A bigger trip every few years." }],
  giving: [{ key: "giving-yearly", name: "Giving fund (zakat / charity)", category: "other", target: 6000, years: 1, monthly: 500, expectedReturn: 4, why: "Planned giving, ready when it’s due." }],
  home: [{ key: "home-down", name: "Property down payment", category: "home", target: 400000, years: 5, expectedReturn: 6, why: "A bigger down payment means a smaller mortgage." }],
  business: [{ key: "business-seed", name: "Startup / business seed fund", category: "other", target: 250000, years: 8, expectedReturn: 7, why: "Your own capital to start something after (or alongside) financial independence." }],
  kids: [{ key: "kids-college", name: "Kids’ university abroad", category: "education", target: 600000, years: 12, expectedReturn: 7, why: "University fees rise faster than prices in general." }],
  parents: [{ key: "parents-care", name: "Parents’ care fund", category: "parents", target: 50000, years: 4, monthly: 1000, expectedReturn: 5, why: "Their health and comfort, without a loan." }],
  health: [{ key: "health-medical", name: "Medical fund (on top of health insurance)", category: "other", target: 50000, years: 5, monthly: 1000, expectedReturn: 5, why: "Spend what you need each month; the rest stays invested for big bills." }],
  wishes: [],
};

/** Suggested goals for the chosen priorities, skipping ones the person already has (matched by name). */
export function suggestedGoals(priorities: string[], currency: "INR" | "AED" | "USD", existingNames: string[] = []): (SuggestedGoal & { priority: PriorityId })[] {
  const table = currency === "INR" ? INDIA : UAE;
  const have = new Set(existingNames.map(n => n.trim().toLowerCase()));
  return LIFE_PRIORITIES.filter(p => priorities.includes(p.id))
    .flatMap(p => table[p.id].map(g => ({ ...g, priority: p.id })))
    .filter(g => !have.has(g.name.toLowerCase()));
}

/** Wish list: how much to set aside each month to buy it in cash by the chosen month (rounded up to 100). */
export function wishMonthly(price: number, months: number, saved = 0): number {
  if (price <= 0 || months <= 0) return 0;
  return Math.ceil(Math.max(0, price - saved) / months / 100) * 100;
}

export const isWish = (category: string) => category === "gadget";
