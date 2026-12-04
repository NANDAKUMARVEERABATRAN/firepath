/**
 * Voice languages for India. English is always the default; the app never switches by itself.
 * A person's own pick is remembered on their device (same key Hindi already used).
 */
export const VOICE_LANGUAGES = [
  { id: "en-IN", label: "English", long: "English (India)", hint: "Say your income, spending or investing" },
  { id: "hi-IN", label: "हिन्दी", long: "हिन्दी (भारत)", hint: "अपनी आय, खर्च या निवेश की जानकारी बोलें या लिखें" },
  { id: "ta-IN", label: "தமிழ்", long: "தமிழ் (இந்தியா)", hint: "உங்கள் வருமானம், செலவு அல்லது முதலீட்டைச் சொல்லுங்கள்" },
  { id: "te-IN", label: "తెలుగు", long: "తెలుగు (భారతదేశం)", hint: "మీ ఆదాయం, ఖర్చు లేదా పెట్టుబడి చెప్పండి" },
  { id: "kn-IN", label: "ಕನ್ನಡ", long: "ಕನ್ನಡ (ಭಾರತ)", hint: "ನಿಮ್ಮ ಆದಾಯ, ಖರ್ಚು ಅಥವಾ ಹೂಡಿಕೆ ಹೇಳಿ" },
] as const;

export type VoiceLang = (typeof VOICE_LANGUAGES)[number]["id"];
export const DEFAULT_VOICE_LANG: VoiceLang = "en-IN";
const KEY = "ff-voice-lang";

export const isVoiceLang = (value: unknown): value is VoiceLang => VOICE_LANGUAGES.some(l => l.id === value);

/** The person's own pick on this device, else English. */
export function storedVoiceLang(): VoiceLang {
  try { const v = window.localStorage.getItem(KEY); return isVoiceLang(v) ? v : DEFAULT_VOICE_LANG; } catch { return DEFAULT_VOICE_LANG; }
}

export function storeVoiceLang(lang: VoiceLang) {
  try { window.localStorage.setItem(KEY, lang); } catch { /* storage unavailable */ }
}

export const voiceHint = (lang: VoiceLang) => VOICE_LANGUAGES.find(l => l.id === lang)?.hint ?? VOICE_LANGUAGES[0].hint;
