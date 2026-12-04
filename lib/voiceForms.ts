/**
 * Browsers write Hindi with or without the nukta dot (हज़ार vs हजार, करोड़ vs करोड). Strip it so both spellings match.
 * NFD splits precomposed nukta letters (U+0958–U+095F) into base + U+093C, which we then drop.
 */
const stripNukta = (text: string) => text.normalize("NFD").replace(/़/g, "").normalize("NFC");
const normalizeKeys = <T,>(map: Record<string, T>) => Object.fromEntries(Object.entries(map).map(([key, value]) => [stripNukta(key), value])) as Record<string, T>;

const units: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const spokenNumbers: Record<string, number> = normalizeKeys({
  ...units,
  ek: 1, eka: 1, do: 2, teen: 3, tin: 3, chaar: 4, char: 4, paanch: 5, panch: 5, cheh: 6, chhe: 6,
  saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15,
  solah: 16, satrah: 17, atharah: 18, unnis: 19, bees: 20, ikkis: 21, bais: 22, teis: 23, chaubis: 24,
  pachis: 25, chhabis: 26, sattais: 27, athais: 28, untis: 29, tees: 30, chaalis: 40, pachaas: 50,
  saath: 60, sattar: 70, assi: 80, nabbe: 90,
  एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, छे: 6, सात: 7, आठ: 8, नौ: 9, दस: 10,
  ग्यारह: 11, बारह: 12, तेरह: 13, चौदह: 14, पंद्रह: 15, सोलह: 16, सत्रह: 17, अठारह: 18, उन्नीस: 19,
  बीस: 20, इक्कीस: 21, बाईस: 22, तेईस: 23, चौबीस: 24, पच्चीस: 25, छब्बीस: 26, सत्ताईस: 27,
  अट्ठाईस: 28, उनतीस: 29, तीस: 30, चालीस: 40, पचास: 50, साठ: 60, सत्तर: 70, अस्सी: 80, नब्बे: 90,
  // Tamil (formal and spoken forms)
  ஒன்று: 1, ஒரு: 1, ஓர்: 1, இரண்டு: 2, ரெண்டு: 2, மூன்று: 3, மூணு: 3, நான்கு: 4, நாலு: 4, ஐந்து: 5, அஞ்சு: 5,
  ஆறு: 6, ஏழு: 7, எட்டு: 8, ஒன்பது: 9, பத்து: 10, பதினொன்று: 11, பன்னிரண்டு: 12, பதிமூன்று: 13, பதினான்கு: 14,
  பதினைந்து: 15, பதினாறு: 16, பதினேழு: 17, பதினெட்டு: 18, பத்தொன்பது: 19, இருபது: 20, முப்பது: 30, நாற்பது: 40,
  ஐம்பது: 50, அம்பது: 50, அறுபது: 60, எழுபது: 70, எண்பது: 80, தொண்ணூறு: 90,
  இருநூறு: 200, முன்னூறு: 300, நானூறு: 400, ஐநூறு: 500, ஐந்நூறு: 500, அறுநூறு: 600, எழுநூறு: 700, எண்ணூறு: 800, தொள்ளாயிரம்: 900,
  இருநூற்று: 200, முன்னூற்று: 300, நானூற்று: 400, ஐநூற்று: 500, ஐந்நூற்று: 500, அறுநூற்று: 600, எழுநூற்று: 700, எண்ணூற்று: 800, தொள்ளாயிரத்து: 900,
  // Telugu
  ఒకటి: 1, ఒక: 1, రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5, అయిదు: 5, ఆరు: 6, ఏడు: 7, ఎనిమిది: 8, తొమ్మిది: 9, పది: 10,
  పదకొండు: 11, పన్నెండు: 12, పదమూడు: 13, పద్నాలుగు: 14, పదిహేను: 15, పదహారు: 16, పదిహేడు: 17, పద్దెనిమిది: 18, పందొమ్మిది: 19,
  ఇరవై: 20, ముప్పై: 30, ముప్ఫై: 30, నలభై: 40, యాభై: 50, ఏభై: 50, అరవై: 60, డెబ్బై: 70, ఎనభై: 80, తొంభై: 90,
  // Kannada
  ಒಂದು: 1, ಎರಡು: 2, ಮೂರು: 3, ನಾಲ್ಕು: 4, ಐದು: 5, ಆರು: 6, ಏಳು: 7, ಎಂಟು: 8, ಒಂಬತ್ತು: 9, ಹತ್ತು: 10,
  ಹನ್ನೊಂದು: 11, ಹನ್ನೆರಡು: 12, ಹದಿಮೂರು: 13, ಹದಿನಾಲ್ಕು: 14, ಹದಿನೈದು: 15, ಹದಿನಾರು: 16, ಹದಿನೇಳು: 17, ಹದಿನೆಂಟು: 18, ಹತ್ತೊಂಬತ್ತು: 19,
  ಇಪ್ಪತ್ತು: 20, ಮೂವತ್ತು: 30, ನಲವತ್ತು: 40, ಐವತ್ತು: 50, ಅರವತ್ತು: 60, ಎಪ್ಪತ್ತು: 70, ಎಂಬತ್ತು: 80, ತೊಂಬತ್ತು: 90,
  ಇನ್ನೂರು: 200, ಮುನ್ನೂರು: 300, ನಾನೂರು: 400, ಐನೂರು: 500, ಒಂಬೈನೂರು: 900,
});
/**
 * Tamil joins a number and ஆயிரம் (thousand) into one word with a sound change: பத்து + ஆயிரம் = பத்தாயிரம்.
 * Dropping the final "ு" of the number gives the stem (பத்த); a few stems are irregular (ஐயாயிரம் = 5000).
 */
const TAMIL_THOUSAND = /(?:ாயிரம்|ாயிரத்து|ாயிரத்தி)$/u;
const tamilStems: Record<string, number> = {
  ...Object.fromEntries(Object.entries(spokenNumbers).filter(([w, v]) => /^[஀-௿]+ு$/u.test(w) && v < 100).map(([w, v]) => [w.slice(0, -1), v])),
  ஐய: 5, மூவ: 3, நான்க: 4, ஓர: 1,
};
const scaleWords: Record<string, number> = normalizeKeys({
  hundred: 100, hundreds: 100, सौ: 100, shau: 100, sau: 100,
  thousand: 1000, thousands: 1000, हज़ार: 1000, हजार: 1000, hazaar: 1000, hajar: 1000, hazar: 1000,
  lakh: 100000, lakhs: 100000, lac: 100000, lacs: 100000, laakh: 100000, लाख: 100000,
  crore: 10000000, crores: 10000000, cr: 10000000, karod: 10000000, karor: 10000000, करोड़: 10000000,
  million: 1000000, millions: 1000000, mn: 1000000, k: 1000, m: 1000000,
  // Tamil (with the "and" forms used inside a number: ஆயிரத்து ஐநூறு = 1,500)
  நூறு: 100, நூற்று: 100, ஆயிரம்: 1000, ஆயிரத்து: 1000, ஆயிரத்தி: 1000,
  லட்சம்: 100000, லட்சத்து: 100000, லட்ச: 100000, இலட்சம்: 100000, இலட்சத்து: 100000, லெட்சம்: 100000, கோடி: 10000000, கோடியே: 10000000,
  // Telugu
  వంద: 100, వందలు: 100, వందల: 100, నూరు: 100, వెయ్యి: 1000, వేయి: 1000, వేలు: 1000, వేల: 1000,
  లక్ష: 100000, లక్షలు: 100000, లక్షల: 100000, కోటి: 10000000, కోట్లు: 10000000, కోట్ల: 10000000,
  // Kannada
  ನೂರು: 100, ಸಾವಿರ: 1000, ಸಾವಿರದ: 1000, ಲಕ್ಷ: 100000, ಲಕ್ಷದ: 100000, ಲಕ್ಷಗಳು: 100000, ಕೋಟಿ: 10000000, ಕೋಟಿಗಳು: 10000000,
});
// Hindi fractions: डेढ़ = 1.5, ढाई = 2.5; modifiers before a number: साढ़े (+0.5), सवा (+0.25), पौने (−0.25).
// "One and a half lakh" is said as one word in Tamil (ஒன்றரை), Telugu (ఒకటిన్నర) and Kannada (ಒಂದೂವರೆ); half alone = 0.5.
const fractionWords: Record<string, number> = normalizeKeys({
  डेढ़: 1.5, dedh: 1.5, ढाई: 2.5, dhai: 2.5, adhai: 2.5,
  அரை: 0.5, ஒன்றரை: 1.5, இரண்டரை: 2.5, ரெண்டரை: 2.5, மூன்றரை: 3.5, மூணரை: 3.5, நாலரை: 4.5, ஐந்தரை: 5.5, அஞ்சரை: 5.5,
  అర: 0.5, ఒకటిన్నర: 1.5, రెండున్నర: 2.5, మూడున్నర: 3.5, నాలుగున్నర: 4.5, ఐదున్నర: 5.5,
  ಅರ್ಧ: 0.5, ಒಂದೂವರೆ: 1.5, ಎರಡೂವರೆ: 2.5, ಮೂರೂವರೆ: 3.5, ನಾಲ್ಕೂವರೆ: 4.5, ಐದೂವರೆ: 5.5,
});
const modifierWords: Record<string, number> = normalizeKeys({ साढ़े: 0.5, sadhe: 0.5, saade: 0.5, सवा: 0.25, sava: 0.25, पौने: -0.25, paune: -0.25 });

// Devanagari, Tamil, Telugu and Kannada digits → 0-9 (each script's digits are 10 consecutive code points).
const DIGIT_ZEROS = [0x0966, 0x0be6, 0x0c66, 0x0ce6];
const normalizeDigits = (text: string) => stripNukta(text).replace(/[०-९௦-௯౦-౯೦-೯]/g, d => { const c = d.codePointAt(0)!; return String(c - DIGIT_ZEROS.find(z => c >= z && c <= z + 9)!); });
const unitPattern = Object.keys(scaleWords).sort((a, b) => b.length - a.length).join("|");
const AND_WORDS = "and|aur|और|மற்றும்|మరియు|ಮತ್ತು";
const JOINER = new RegExp(`^[\\s,]*(?:${AND_WORDS})?[\\s,]*$`, "iu");
const scalesLongestFirst =Object.keys(scaleWords).filter(w => w.length > 2).sort((a, b) => b.length - a.length);

/** Splits a number joined to its scale word: "పదివేలు" → ["పది", "వేలు"], "பத்தாயிரம்" → ["பத்த", "ஆயிரம்"]. */
function splitJoined(word: string): string[] {
  if (word in spokenNumbers || word in scaleWords || word in fractionWords || word in modifierWords) return [word];
  if (TAMIL_THOUSAND.test(word)) { const stem = word.replace(TAMIL_THOUSAND, ""); if (stem in tamilStems) return [stem, "ஆயிரம்"]; }
  for (const scale of scalesLongestFirst) {
    if (word.length > scale.length && word.endsWith(scale)) {
      const head = word.slice(0, -scale.length);
      if (head in spokenNumbers || head in fractionWords) return [head, scale];
    }
  }
  return [word];
}

export function parseSpokenAmount(text: string): number | null {
  const normalized = normalizeDigits(text);

  // Digits, optionally followed by a unit. Consecutive groups with falling units add up: "1 lakh 50 thousand".
  const groupRegex = new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s*(${unitPattern})?(?![\\p{L}\\p{M}])`, "giu");
  const groups = [...normalized.matchAll(groupRegex)];
  if (groups.length) {
    let total = 0;
    let lastScale = Infinity;
    let lastEnd = -1;
    for (const group of groups) {
      if (lastEnd >= 0 && !JOINER.test(normalized.slice(lastEnd, group.index))) break;
      const base = Number(group[1].replaceAll(",", ""));
      const scale = group[2] ? scaleWords[group[2].toLowerCase()] ?? 1 : 1;
      if (!Number.isFinite(base) || scale >= lastScale) break;
      total += base * scale;
      lastScale = scale;
      lastEnd = (group.index ?? 0) + group[0].length;
      if (scale === 1) break;
    }
    return Number.isFinite(total) ? total : null;
  }

  // Number words: "two lakh fifty thousand", "पाँच हज़ार", "do lakh", "डेढ़ लाख", "साढ़े तीन लाख".
  const tokens = (normalized.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []).flatMap(splitJoined);
  let total = 0;
  let current = 0;
  let modifier = 0;
  let found = false;
  for (const word of tokens) {
    if (word in modifierWords) { modifier = modifierWords[word]; continue; }
    if (word in fractionWords) { current += fractionWords[word]; found = true; continue; }
    if (word in spokenNumbers) { current += spokenNumbers[word] + modifier; modifier = 0; found = true; continue; }
    if (word in tamilStems) { current += tamilStems[word]; found = true; continue; }
    if (word in scaleWords) {
      found = true;
      const scale = scaleWords[word];
      const base = current > 0 ? current : 1; // "lakh" alone = 1 lakh; "half lakh" = 0.5 lakh
      if (scale === 100) current = base * scale;
      else { total += base * scale; current = 0; }
    }
  }
  const value = total + current;
  return found && Number.isFinite(value) && value > 0 ? value : null;
}

/** Field names in Tamil, Telugu and Kannada (plain forms, as speech recognition writes them). */
const SOUTH: Record<string, [string[], string[], string[]]> = {
  income: [["வருமானம்"], ["ఆదాయం"], ["ಆದಾಯ"]],
  salary: [["சம்பளம்"], ["జీతం"], ["ಸಂಬಳ"]],
  expenses: [["செலவு", "செலவுகள்"], ["ఖర్చు", "ఖర్చులు"], ["ಖರ್ಚು", "ವೆಚ್ಚ"]],
  invested: [["முதலீடு"], ["పెట్టుబడి"], ["ಹೂಡಿಕೆ"]],
  "monthly investment": [["மாத முதலீடு", "முதலீடு"], ["నెలవారీ పెట్టుబడి", "పెట్టుబడి"], ["ಮಾಸಿಕ ಹೂಡಿಕೆ", "ಹೂಡಿಕೆ"]],
  debt: [["கடன்"], ["అప్పు", "రుణం"], ["ಸಾಲ"]],
  liabilities: [["கடன்கள்", "கடன்"], ["అప్పులు", "అప్పు"], ["ಸಾಲಗಳು", "ಸಾಲ"]],
  assets: [["சொத்து", "சொத்துக்கள்"], ["ఆస్తి", "ఆస్తులు"], ["ಆಸ್ತಿ", "ಆಸ್ತಿಗಳು"]],
  "emergency fund": [["அவசர நிதி"], ["అత్యవసర నిధి"], ["ತುರ್ತು ನಿಧಿ"]],
};
SOUTH.expense = SOUTH.spending = SOUTH.expenses;
SOUTH.investment = SOUTH["investment per month"] = SOUTH.invested;
SOUTH["invested monthly"] = SOUTH["monthly investment"];
SOUTH["total assets"] = SOUTH["overall assets"] = SOUTH.assets;
SOUTH["emergency savings"] = SOUTH["emergency fund"];
SOUTH["debt balance"] = SOUTH.liabilities;
const SOUTH_ALIASES: Record<string, string[]> = Object.fromEntries(Object.entries(SOUTH).map(([k, v]) => [k, v.flat()]));
const SOUTH_LABEL_WORDS = [...new Set(Object.values(SOUTH_ALIASES).flat())].sort((a, b) => b.length - a.length).join("|");

export function parseLabeledAmount(text: string, labels: string[]): number | null {
  const hindiAliases: Record<string, string[]> = {
    income: ["aamdani", "आमदनी", "आय"], salary: ["vetan", "वेतन", "तनख्वाह"], expenses: ["kharcha", "खर्च", "खर्चा"], expense: ["kharcha", "खर्च"],
    spending: ["kharcha", "खर्च"], invested: ["nivesh", "निवेश"], investment: ["nivesh", "निवेश"], "debt paid": ["karz bhugtan", "कर्ज भुगतान"],
    debt: ["karz", "कर्ज", "ऋण"], "loan payment": ["loan ki kist", "लोन की किस्त"], "investment income": ["nivesh se aamdani", "निवेश से आय"],
    "total assets": ["kul sampatti", "कुल संपत्ति", "कुल परिसंपत्ति"], "overall assets": ["overall sampatti", "कुल संपत्ति"], assets: ["sampatti", "संपत्ति", "परिसंपत्ति"],
    "fire accessible funds": ["FIRE ke liye uplabdh", "FIRE के लिए उपलब्ध राशि"], "fire funds": ["FIRE funds", "FIRE राशि"], "available now": ["abhi uplabdh", "अभी उपलब्ध"],
    "later retirement funds": ["retirement ke liye", "सेवानिवृत्ति के लिए"], "retirement funds": ["retirement funds", "सेवानिवृत्ति निधि"],
    liabilities: ["karz", "कर्ज", "ऋण", "देयताएं", "देनदारियां"], "debt balance": ["karz balance", "कर्ज शेष"],
    "emergency fund": ["आपातकालीन निधि", "आपातकालीन बचत"], "emergency savings": ["आपातकालीन बचत"],
    "monthly investment": ["mahina nivesh", "मासिक निवेश", "महीने का निवेश"], "investment per month": ["मासिक निवेश"], "invested monthly": ["हर महीने निवेश"],
  };
  const allLabels = [...new Set(labels.flatMap(label => [label, ...(hindiAliases[label.toLowerCase()] ?? []), ...(SOUTH_ALIASES[label.toLowerCase()] ?? [])]).map(stripNukta))];
  const escapedLabels = allLabels
    .sort((a, b) => b.length - a.length)
    .map(label => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const laterLabels = stripNukta("investment income|income|salary|expenses?|spending|invested|investment|debt(?:\\s+paid)?|loan(?:\\s+payment)?|assets?|portfolio|fire[ -]?(?:accessible[ -]?)?funds|FIRE राशि|FIRE के लिए उपलब्ध राशि|retirement funds|later retirement|emergency (?:fund|savings)|monthly investment|liabilities|age|निवेश से (?:आय|आमदनी)|आमदनी|आय|वेतन|तनख्वाह|खर्च|खर्चा|निवेश|कुल संपत्ति|कुल परिसंपत्ति|संपत्ति|परिसंपत्ति|देयताएं|देनदारियां|सेवानिवृत्ति(?:\\s+निधि)?|आपातकालीन (?:निधि|बचत)|कर्ज(?:\\s+भुगतान|\\s+शेष)?|ऋण|लोन की किस्त|मासिक निवेश") + `|${SOUTH_LABEL_WORDS}`;
  const match = normalizeDigits(text).match(new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${escapedLabels})(?![\\p{L}\\p{M}\\p{N}])(?!(?:\\s+(?:income|payouts?|dividends?)\\b|\\s+से\\s+(?:आय|आमदनी)))(?:\\s+(?:is|are|was|of|around|about|है))?\\s+(.+?)(?=(?<![\\p{L}\\p{M}\\p{N}])(?:${laterLabels})(?![\\p{L}\\p{M}\\p{N}])|$)`, "iu"));
  return match ? parseSpokenAmount(match[1]) : null;
}
