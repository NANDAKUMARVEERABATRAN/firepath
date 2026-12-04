import Link from "next/link";
import { BarChart3, BookOpen, CalendarPlus, CreditCard, FileText, Landmark, Receipt, Target } from "lucide-react";

/** Banking-app style shortcut row: the things people do most, one tap each. */
const ACTIONS = [
  { href: "/month", label: "Log month", icon: CalendarPlus, tone: "green" },
  { href: "/accounts", label: "Portfolio", icon: Landmark, tone: "blue" },
  { href: "/goals", label: "Goals", icon: Target, tone: "gold" },
  { href: "/debt", label: "Debt plan", icon: CreditCard, tone: "navy" },
  { href: "/trends", label: "Trends", icon: BarChart3, tone: "blue" },
  { href: "/report", label: "Report", icon: FileText, tone: "green" },
  { href: "/tax", label: "Tax", icon: Receipt, tone: "navy" },
  { href: "/learn", label: "Learn", icon: BookOpen, tone: "gold" },
] as const;

export default function QuickActions() {
  return <nav className="quick-actions" aria-label="Quick actions">
    {ACTIONS.map(a => <Link key={a.href} href={a.href} className={`qa qa-${a.tone}`}><span className="qa-icon"><a.icon size={20} strokeWidth={2.2} /></span><span className="qa-label">{a.label}</span></Link>)}
  </nav>;
}
