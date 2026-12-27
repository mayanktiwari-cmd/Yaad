// REST codes shared by Document AI, Saaras v4 and Sarvam Translate.
// https://docs.sarvam.ai/api/getting-started/supported-languages
export const bulbulLanguages = [
  "en-IN", "hi-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN",
] as const;
export const languages = [
  ...bulbulLanguages, "as-IN", "brx-IN", "doi-IN", "ks-IN", "kok-IN", "mai-IN",
  "mni-IN", "ne-IN", "sa-IN", "sat-IN", "sd-IN", "ur-IN",
] as const;
export type Language = typeof languages[number];
export type BulbulLanguage = typeof bulbulLanguages[number];
export const names: Record<Language, string> = {
  "en-IN": "English", "hi-IN": "Hindi", "bn-IN": "Bengali", "gu-IN": "Gujarati",
  "kn-IN": "Kannada", "ml-IN": "Malayalam", "mr-IN": "Marathi", "od-IN": "Odia",
  "pa-IN": "Punjabi", "ta-IN": "Tamil", "te-IN": "Telugu", "as-IN": "Assamese",
  "brx-IN": "Bodo", "doi-IN": "Dogri", "ks-IN": "Kashmiri", "kok-IN": "Konkani",
  "mai-IN": "Maithili", "mni-IN": "Manipuri", "ne-IN": "Nepali", "sa-IN": "Sanskrit",
  "sat-IN": "Santali", "sd-IN": "Sindhi", "ur-IN": "Urdu",
};
export const nativeNames: Record<Language, string> = {
  "en-IN": "English", "hi-IN": "हिन्दी", "bn-IN": "বাংলা", "gu-IN": "ગુજરાતી",
  "kn-IN": "ಕನ್ನಡ", "ml-IN": "മലയാളം", "mr-IN": "मराठी", "od-IN": "ଓଡ଼ିଆ",
  "pa-IN": "ਪੰਜਾਬੀ", "ta-IN": "தமிழ்", "te-IN": "తెలుగు", "as-IN": "অসমীয়া",
  "brx-IN": "बर’", "doi-IN": "डोगरी", "ks-IN": "کٲشُر", "kok-IN": "कोंकणी",
  "mai-IN": "मैथिली", "mni-IN": "ꯃꯤꯇꯩꯂꯣꯟ", "ne-IN": "नेपाली", "sa-IN": "संस्कृतम्",
  "sat-IN": "ᱥᱟᱱᱛᱟᱲᱤ", "sd-IN": "سنڌي", "ur-IN": "اردو",
};

export function isLanguage(code: unknown): code is Language {
  return typeof code === "string" && Object.hasOwn(names, code);
}

export function hasBulbul(code: Language): code is BulbulLanguage {
  return bulbulLanguages.some((lang) => lang === code);
}

// Shared scripts (e.g. Marathi and Hindi) need a document or user hint.
// An inferred language is always editable before playback or translation.
const scripts: [RegExp, Language][] = [
  [/\p{Script=Tamil}/u, "ta-IN"], [/\p{Script=Telugu}/u, "te-IN"],
  [/\p{Script=Gujarati}/u, "gu-IN"], [/\p{Script=Kannada}/u, "kn-IN"],
  [/\p{Script=Malayalam}/u, "ml-IN"], [/\p{Script=Oriya}/u, "od-IN"],
  [/\p{Script=Gurmukhi}/u, "pa-IN"], [/[ৰৱ]/u, "as-IN"], [/\p{Script=Bengali}/u, "bn-IN"],
  [/\p{Script=Meetei_Mayek}/u, "mni-IN"], [/\p{Script=Ol_Chiki}/u, "sat-IN"],
  [/\p{Script=Arabic}/u, "ur-IN"], [/\p{Script=Devanagari}/u, "hi-IN"],
];
export function speechLanguage(text: string): Language {
  const sample = text.trim();
  const named = languages.find((code) => nativeNames[code] === sample);
  if (named) return named;
  return scripts.find(([pattern]) => pattern.test(text))?.[1] ?? "en-IN";
}
