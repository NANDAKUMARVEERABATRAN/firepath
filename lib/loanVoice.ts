import { parseSpokenAmount } from "./voiceForms.ts";

/**
 * Loans by voice: "personal loan 3 lakh at 14 percent EMI 10k, credit card 80 thousand, home loan 24 lakh 8.5% EMI 32,000".
 * The text is split at each loan name; in each part the amount before "EMI" is what's owed, the amount after it the EMI,
 * and a number followed by % / percent / प्रतिशत is the interest rate. English, Hinglish and Hindi loan names.
 */

export type SpokenLoan = { category: string; name: string; balance: number | null; rate: number | null; emi: number | null };

const KINDS: [RegExp, string, string][] = [
  [/\b(home|housing|house)\s+loan\b|होम\s*लोन|गृह\s*ऋण/i, "home_loan", "Home loan"],
  [/\b(car|bike|vehicle|two[-\s]?wheeler|scooter)\s+loan\b|कार\s*लोन/i, "vehicle_loan", "Vehicle loan"],
  [/\b(education|student|study)\s+loan\b|एजुकेशन\s*लोन/i, "education_loan", "Education loan"],
  [/\bgold\s+loan\b|गोल्ड\s*लोन/i, "gold_loan", "Gold loan"],
  [/\bpersonal\s+loan\b|पर्सनल\s*लोन/i, "personal_loan", "Personal loan"],
  [/\bcredit\s*cards?(\s+(dues?|bill|balance|outstanding))?\b|\bcard\s+dues?\b|क्रेडिट\s*कार्ड/i, "credit_card", "Credit card"],
  [/\bloan\b|लोन|कर्ज|ऋण/i, "other", "Loan"],
];
const EMI_WORD = /\b(emi|e\.m\.i\.?|installment|instalment|kist|monthly payment|minimum due)\b|किस्त|ईएमआई/i;
const RATE = /(\d+(?:\.\d+)?)\s*(%|percent|per\s*cent|pratishat|प्रतिशत)/i;
const RATE_WORDS = /([\p{L}\p{M}]+\s+)(percent|per\s*cent|pratishat|प्रतिशत)/iu;

/** Finds the loan names in the text, in order (a specific name wins over the generic "loan" inside it). */
function findKinds(text: string): { index: number; end: number; category: string; name: string }[] {
  const hits: { index: number; end: number; category: string; name: string }[] = [];
  for (const [re, category, name] of KINDS) {
    const global = new RegExp(re.source, "giu");
    for (const m of text.matchAll(global)) {
      const index = m.index ?? 0, end = index + m[0].length;
      if (hits.some(h => index < h.end && end > h.index)) continue; // already covered by a more specific name
      hits.push({ index, end, category, name });
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

function readRate(part: string): { rate: number | null; rest: string } {
  const digits = part.match(RATE);
  if (digits) { const r = Number(digits[1]); return { rate: r > 0 && r <= 60 ? r : null, rest: part.replace(digits[0], " ") }; }
  const words = part.match(RATE_WORDS);
  if (words) { const r = parseSpokenAmount(words[1]); return { rate: r && r > 0 && r <= 60 ? r : null, rest: part.replace(words[0], " ") }; }
  return { rate: null, rest: part };
}

export function parseSpokenLoans(text: string): SpokenLoan[] {
  const kinds = findKinds(text);
  return kinds.map((k, i) => {
    const part = text.slice(k.end, kinds[i + 1]?.index ?? text.length);
    const { rate, rest } = readRate(part);
    const emiAt = rest.search(EMI_WORD);
    const before = emiAt >= 0 ? rest.slice(0, emiAt) : rest;
    const after = emiAt >= 0 ? rest.slice(emiAt).replace(EMI_WORD, " ") : "";
    const clean = (s: string) => s.replace(/\b(outstanding|balance|pending|remaining|baaki|bacha|owe|of|is|at|rate|interest|and|aur|with)\b/gi, " ");
    const balance = parseSpokenAmount(clean(before));
    const emi = after ? parseSpokenAmount(clean(after)) : null;
    return { category: k.category, name: k.name, balance: balance && balance > 0 ? balance : null, rate, emi: emi && emi > 0 ? emi : null };
  }).filter(l => l.balance !== null || l.emi !== null);
}
