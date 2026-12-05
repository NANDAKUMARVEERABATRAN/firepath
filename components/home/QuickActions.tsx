import Link from "next/link";
import { BarChart3, BookOpen, CalendarPlus, CreditCard, Flame, Landmark, ReceiptText, Target } from "lucide-react";

/**
 * Banking-app style shortcut row: the things people do most, one tap each.
 * FIRE plan first (the main goal), then the monthly habits (log the month, add a spend), then side goals and wealth.
 */
const ACTIONS = [
  { href: "/plan", label: "FIRE plan", icon: Flame, tone: "gold" },
  { href: "/month", label: "Log month", icon: CalendarPlus, tone: "green" },
  { href: "/month#add-spend", label: "Add spend", icon: ReceiptText, tone: "green" },
  { href: "/goals", label: "Goals", icon: Target, tone: "gold" },
  { href: "/accounts", label: "Portfolio", icon: Landmark, tone: "blue" },
  { href: "/debt", label: "Debt plan", icon: CreditCard, tone: "navy" },
  { href: "/trends", label: "Trends", icon: BarChart3, tone: "blue" },
  { href: "/learn", label: "Principles", icon: BookOpen, tone: "navy" },
] as const;

export default function QuickActions() {
  return <nav className="quick-actions" aria-label="Quick actions">
    {ACTIONS.map(a => <Link key={a.label} href={a.href} className={`qa qa-${a.tone}`}><span className="qa-icon"><a.icon size={20} strokeWidth={2.2} /></span><span className="qa-label">{a.label}</span></Link>)}
  </nav>;
}
