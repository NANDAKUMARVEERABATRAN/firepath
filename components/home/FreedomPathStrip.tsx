import Link from "next/link";
import { Check, ChevronRight, Lock, Map as MapIcon } from "lucide-react";
import type { PathLevel } from "@/lib/freedomPath";

/**
 * The Freedom Path, upfront on Home: one dot per money level (cleared / you are here / locked),
 * the current level's progress and one tap to work on it. The full list lives in the Rewards tab.
 */
export default function FreedomPathStrip({ path, current, onSeeAll }: { path: PathLevel[]; current: PathLevel | null; onSeeAll: () => void }) {
  const cleared = path.filter(l => l.cleared).length;
  return <section className="fp-strip" aria-label="Your Freedom Path">
    <div className="fp-head">
      <p><MapIcon size={14} /> FREEDOM PATH <span>{cleared}/{path.length} levels</span></p>
      <button type="button" className="text-link" onClick={onSeeAll}>All levels <ChevronRight size={14} /></button>
    </div>
    <ol className="fp-dots">
      {path.map(l => {
        const here = current?.id === l.id;
        return <li key={l.id} className={l.cleared ? "done" : here ? "here" : ""} title={`Level ${l.level} · ${l.title}${l.cleared ? " (cleared)" : ""}`}>
          <span>{l.cleared ? <Check size={13} strokeWidth={3} /> : here ? l.level : <Lock size={11} />}</span>
        </li>;
      })}
    </ol>
    {current ? <Link href={current.href} className="fp-current">
      <div>
        <small>LEVEL {current.level} · YOU ARE HERE</small>
        <strong>{current.title}</strong>
        <i className="fp-bar"><b style={{ width: `${Math.max(4, current.progress * 100)}%` }} /></i>
        <span>{current.progressLabel}</span>
      </div>
      <em>Go <ChevronRight size={16} /></em>
    </Link> : <p className="fp-done">🥂 Every level cleared. You’ve reached financial independence with room to spare.</p>}
  </section>;
}
