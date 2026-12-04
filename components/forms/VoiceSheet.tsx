"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import QuickLog from "@/components/forms/QuickLog";

/**
 * The 🎙️ button in the app bar opens this sheet from any page: it starts listening right away,
 * reads what was said, and shows it for review before saving. Pages that show data reload on close after a save.
 */
export default function VoiceSheet({ onClose }: { onClose: () => void }) {
  const saved = useRef(false);
  const close = () => { onClose(); if (saved.current) window.location.reload(); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    document.body.classList.add("sheet-open");
    return () => { window.removeEventListener("keydown", onKey); document.body.classList.remove("sheet-open"); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className="voice-sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="voice-sheet" role="dialog" aria-modal="true" aria-label="Say it to FIREpath">
      <button type="button" className="voice-sheet-close" onClick={close} aria-label="Close"><X size={20} /></button>
      <QuickLog compact autoListen onSaved={() => { saved.current = true; }} />
      <p className="voice-sheet-foot">Try: “Swiggy 450, petrol 2,000” · “salary 1.2 lakh aaya, SIP 25k” · “home loan outstanding 24 lakh”. Prefer forms? <Link href="/month" onClick={onClose}>Open This month</Link></p>
    </div>
  </div>;
}
