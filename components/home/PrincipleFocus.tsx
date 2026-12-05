import Link from "next/link";
import { BookOpen, ChevronRight } from "lucide-react";
import type { PrincipleInAction } from "@/lib/bookCoach";

/**
 * Pillar 3 on Home: the book principle you're closest to putting into practice, earned by what you do
 * (not by reading), and how many you already practise. Our own summaries; FIREpath isn't affiliated with the books.
 */
export default function PrincipleFocus({ applied, onSeeAll }: { applied: PrincipleInAction[]; onSeeAll: () => void }) {
  if (!applied.length) return null;
  const earned = applied.filter(p => p.earned).length;
  const next = applied.filter(p => !p.earned).sort((a, b) => b.progress - a.progress)[0];
  return <section className="pf-card" aria-label="Book principle you're practising">
    <div className="pf-head">
      <p><BookOpen size={14} /> BOOK PRINCIPLES <span>{earned}/{applied.length} practised</span></p>
      <button type="button" className="text-link" onClick={onSeeAll}>All <ChevronRight size={14} /></button>
    </div>
    {next ? <div className="pf-body">
      <small>PRACTISING NOW · {next.book.toUpperCase()}</small>
      <strong>{next.title}</strong>
      <span>{next.how}</span>
      <i className="pf-bar"><b style={{ width: `${Math.max(4, next.progress * 100)}%` }} /></i>
      <em>{next.progressLabel} · +60 XP when done · <Link href="/learn">Why it works</Link></em>
    </div> : <p className="pf-body"><strong>🎓 You practise every principle we track.</strong> <Link href="/learn">Revisit the ideas</Link></p>}
  </section>;
}
