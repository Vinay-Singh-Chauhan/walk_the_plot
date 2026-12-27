/** The 11 languages Bulbul v4-flash speaks (docs.sarvam.ai, 27 Dec 2026) and Tara's voice in each. */
export const LANGUAGES = Object.freeze({
  en: { tag: "en-IN", name: "English", script: null, speaker: "ishita_en_stories" },
  hi: { tag: "hi-IN", name: "Hindi", script: "Devanagari", speaker: "ishita_enhi_companion" },
  bn: { tag: "bn-IN", name: "Bengali", script: "Bengali", speaker: "roopa_bn_conversational" },
  gu: { tag: "gu-IN", name: "Gujarati", script: "Gujarati", speaker: "pooja_gu_conversational" },
  kn: { tag: "kn-IN", name: "Kannada", script: "Kannada", speaker: "chaitra_kn_narration" },
  ml: { tag: "ml-IN", name: "Malayalam", script: "Malayalam", speaker: "anagha_ml_companion" },
  mr: { tag: "mr-IN", name: "Marathi", script: "Devanagari", speaker: "ishita_mr_conversational" },
  od: { tag: "od-IN", name: "Odia", script: "Oriya", speaker: "barsha_or_stories" },
  // No clearly female Punjabi persona exists. Tara's Hindi voice reads Gurmukhi correctly (checked with Saaras).
  pa: { tag: "pa-IN", name: "Punjabi", script: "Gurmukhi", speaker: "ishita_enhi_companion" },
  ta: { tag: "ta-IN", name: "Tamil", script: "Tamil", speaker: "meenakshi_ta_narration" },
  te: { tag: "te-IN", name: "Telugu", script: "Telugu", speaker: "lavanya_te_narration" },
});

/** Share of letters written in the language's own script, from 0 to 1. */
export function nativeShare(text, script) {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!script || letters.length === 0) return 1;
  const native = new RegExp(`\\p{Script=${script}}`, "u");
  return letters.filter((c) => native.test(c)).length / letters.length;
}
