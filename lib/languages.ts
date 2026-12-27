export const languages = ["hi-IN", "en-IN", "bn-IN", "ta-IN", "te-IN", "mr-IN"] as const;
export type Language = typeof languages[number];
export const names: Record<Language, string> = {
  "hi-IN": "हिन्दी", "en-IN": "English", "bn-IN": "বাংলা",
  "ta-IN": "தமிழ்", "te-IN": "తెలుగు", "mr-IN": "मराठी",
};

export function speechLanguage(text: string): Language {
  if (/\p{Script=Tamil}/u.test(text)) return "ta-IN";
  if (/\p{Script=Telugu}/u.test(text)) return "te-IN";
  if (/\p{Script=Bengali}/u.test(text)) return "bn-IN";
  return /\p{Script=Devanagari}/u.test(text) ? "hi-IN" : "en-IN";
}
