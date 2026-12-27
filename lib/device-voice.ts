import type { Language } from "./languages";

// Do not let the browser choose a network voice or a different language.
export function localVoice<T extends Pick<SpeechSynthesisVoice, "lang" | "localService">>(
  voices: readonly T[], language: Language,
) {
  const base = language.split("-")[0];
  return voices.find((voice) => voice.localService && voice.lang.toLowerCase().split(/[-_]/)[0] === base);
}
