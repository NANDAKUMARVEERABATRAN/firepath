/**
 * Read-back for voice logging: after FIREpath understands a sentence, it says back what it will save
 * ("Salary 1.2 lakh reached your bank, Swiggy 1,800 in dining out… Shall I save?") and listens for yes / no.
 * Pure functions so the wording and the yes/no detection are testable.
 */

export type ReadBackItem = { kind: "checkin" | "spend" | "holding"; label: string; amount: number; detail?: string };

/** Amounts the way people say them: "1.2 lakh", "25 thousand", "2.5 crore", "1,800" (INR); "3,500 dirhams" (AED). */
export function spokenAmount(value: number, currency: "INR" | "AED" | "USD" = "INR"): string {
  const v = Math.round(Math.abs(value));
  const trim = (n: number) => String(Number(n.toFixed(2)));
  if (currency !== "INR") return `${v.toLocaleString("en-US")} ${currency === "AED" ? "dirhams" : "dollars"}`;
  if (v >= 10000000) return `${trim(v / 10000000)} crore`;
  if (v >= 100000) return `${trim(v / 100000)} lakh`;
  if (v >= 10000 && v % 1000 === 0) return `${v / 1000} thousand`;
  return `${v.toLocaleString("en-IN")} rupees`;
}

/** One short, speakable sentence. Long lists are cut to the first few items plus "and N more". */
export function readBackText(items: ReadBackItem[], currency: "INR" | "AED" | "USD" = "INR", max = 5): string {
  if (!items.length) return "I couldn’t find anything to save. Please try again.";
  const say = (i: ReadBackItem) => i.kind === "spend"
    ? `${i.label} ${spokenAmount(i.amount, currency)}${i.detail ? ` in ${i.detail.toLowerCase()}` : ""}`
    : i.kind === "holding"
      ? `${i.label} balance ${spokenAmount(i.amount, currency)}`
      : `${i.label.toLowerCase()} ${spokenAmount(i.amount, currency)}`;
  const shown = items.slice(0, max).map(say);
  const more = items.length - shown.length;
  const list = shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(", ")}${more > 0 ? ", " : " and "}${shown.at(-1)}`;
  const tail = more > 0 ? `, and ${more} more` : "";
  return `I heard: ${list}${tail}. Shall I save ${items.length === 1 ? "it" : "these"}? Say yes or no.`;
}

// "No" words are checked first, so "not correct" or "नहीं सही" isn't read as a yes.
const NO = /\b(no|nope|nah|cancel|wrong|stop|don'?t|do not|not|nahi|nahin|mat|galat|illa|illai|vendam|vaddu|kaadu|beda)\b|नहीं|नही|ना\b|गलत|मत|இல்லை|வேண்டாம்|தப்பு|కాదు|వద్దు|తప్పు|ಇಲ್ಲ|ಬೇಡ|ತಪ್ಪು/i;
const YES = /\b(yes|yeah|yep|yup|ya|sure|save|saved|ok|okay|correct|right|confirm|done|go ahead|haan|haa|han|ha|ji|sahi|theek|thik|seri|sari|aama|aam|avunu|sare|houdu|hoon)\b|हाँ|हां|हा\b|जी|ठीक|सही|சரி|ஆமா|ஆம்|ஓகே|అవును|సరే|ఓకే|ಹೌದು|ಸರಿ|ಓಕೆ/i;

/** What the person answered after the read-back: "yes", "no", or null when it isn't clear. */
export function confirmIntent(said: string): "yes" | "no" | null {
  const s = said.trim();
  if (!s) return null;
  if (NO.test(s)) return "no";
  if (YES.test(s)) return "yes";
  return null;
}

const KEY = "ff-voice-readback";
/** Read-back is on unless the person turned it off on this device. */
export function readBackEnabled(): boolean {
  try { return window.localStorage.getItem(KEY) !== "off"; } catch { return true; }
}
export function setReadBackEnabled(on: boolean) {
  try { window.localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* storage unavailable */ }
}
