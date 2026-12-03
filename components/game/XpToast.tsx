"use client";

import { useEffect } from "react";

/** A small "+40 XP" reward that floats up and fades out. */
export default function XpToast({ text, onDone }: { text: string; onDone: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 2600);
    try { navigator.vibrate?.(25); } catch { /* not supported */ }
    return () => window.clearTimeout(timer);
  }, [onDone, text]);
  return <div className="xp-toast" role="status" aria-live="polite">{text}</div>;
}
