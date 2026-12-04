/**
 * How each main page connects to the rest of the app: where its numbers come from and what it feeds.
 * One list so every page tells the same story (matches the app map: monthly flow, FIRE number, wealth → freedom date).
 */
export type Link = { label: string; detail: string; href?: string };
export type PageConnections = { from: Link[]; to: Link[] };

export const CONNECTIONS = {
  month: {
    from: [
      { label: "Profile", detail: "your usual numbers pre-fill the month", href: "/profile" },
      { label: "Say it", detail: "speak a line, it fills these fields" },
    ],
    to: [
      { label: "Savings rate & FIRE score", detail: "average of your last 3 months", href: "/dashboard" },
      { label: "Freedom date", detail: "moves with what you invest", href: "/journey#progress" },
      { label: "Portfolio", detail: "EPF, NPS and SIPs, after you confirm", href: "/accounts" },
      { label: "Trends & report", detail: "every month you log", href: "/trends" },
    ],
  },
  accounts: {
    from: [
      { label: "This month", detail: "adds EPF, NPS and SIPs each month", href: "/month" },
      { label: "CAS import", detail: "exact fund values, on this page" },
    ],
    to: [
      { label: "Net worth & FIRE portfolio", detail: "on Home", href: "/journey" },
      { label: "Goals", detail: "linked items fund a goal, not FIRE", href: "/goals" },
      { label: "My FIRE plan", detail: "how close you are to your number", href: "/plan" },
      { label: "Loans & debt plan", detail: "your loans and EMIs", href: "/debt" },
    ],
  },
  plan: {
    from: [
      { label: "Profile", detail: "usual spending sets your FIRE number", href: "/profile" },
      { label: "Portfolio", detail: "FIRE portfolio = items marked for FIRE", href: "/accounts" },
      { label: "This month", detail: "monthly investing, last 3 months", href: "/month" },
    ],
    to: [
      { label: "Freedom date & progress", detail: "on Home", href: "/journey#progress" },
      { label: "FIRE score", detail: "your plan’s health", href: "/dashboard" },
    ],
  },
  goals: {
    from: [{ label: "Portfolio", detail: "items you link are each goal’s savings", href: "/accounts" }],
    to: [
      { label: "Kept apart from FIRE", detail: "goal money never counts toward your FIRE number" },
      { label: "Home", detail: "goal progress", href: "/journey#progress" },
    ],
  },
  debt: {
    from: [
      { label: "Portfolio", detail: "loans: balance, rate, EMI", href: "/accounts" },
      { label: "This month", detail: "the EMIs you pay", href: "/month" },
    ],
    to: [
      { label: "Net worth", detail: "what you own minus what you owe", href: "/journey" },
      { label: "Freedom date", detail: "freed-up EMIs become investing", href: "/plan" },
    ],
  },
} satisfies Record<string, PageConnections>;

export type ConnectedPage = keyof typeof CONNECTIONS;
