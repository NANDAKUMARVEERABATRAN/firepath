"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { loadPriorities } from "@/components/goals/LifePriorities";

/** Home nudge until the person tells us what matters to them besides FIRE (travel, giving, a house, a startup…). */
export default function LifePrioritiesPrompt({ userId }: { userId: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let active = true;
    try { if (localStorage.getItem(`ff-life-priorities-skip-${userId}`)) return; } catch { /* ignore */ }
    void loadPriorities(userId).then(list => { if (active) setShow(!list?.length); });
    return () => { active = false; };
  }, [userId]);
  if (!show) return null;
  return <section className="life-pri-prompt">
    <span className="life-pri-prompt-emoji">✈️🤲🏠🚀</span>
    <div><b>What matters to you besides FIRE?</b><small>Travel, giving, a house, a startup, your kids… Tell us in 30 seconds and get a goal plan for each, next to your FIRE goal.</small></div>
    <Link href="/goals#priorities" className="button button-primary">Tell us</Link>
    <button type="button" className="text-link" onClick={() => { try { localStorage.setItem(`ff-life-priorities-skip-${userId}`, "1"); } catch { /* ignore */ } setShow(false); }}>Later</button>
  </section>;
}
