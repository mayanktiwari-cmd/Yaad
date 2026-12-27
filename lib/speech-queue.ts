import type { Language } from "./languages";
import { noteRequest } from "./note-request";

type Prepared = { key: string; audio: Promise<string>; controller: AbortController };

function request(text: string, language: Language, signal: AbortSignal) {
  return noteRequest<{ audio: string }>("/api/speech", "Couldn’t load speech. Try again.", {
    method: "POST", signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ text, language }),
  }).then(({ audio }) => {
    if (!audio) throw new Error("No audio returned. Try again.");
    return audio;
  });
}

// Holds one section of speech fetched shortly before it is needed, so long
// readings play without a pause between sections.
export function createSpeechQueue() {
  let next: Prepared | null = null;
  const keyOf = (text: string, language: Language) => language + "\n" + text;
  function clear() {
    next?.controller.abort();
    next = null;
  }
  return {
    clear,
    prepare(text: string, language: Language) {
      const key = keyOf(text, language);
      if (next?.key === key) return;
      clear();
      const controller = new AbortController();
      const audio = request(text, language, controller.signal);
      audio.catch(() => undefined); // Reported by take, which asks again.
      next = { key, audio, controller };
    },
    take(text: string, language: Language, signal: AbortSignal): Promise<string> {
      const ready = next?.key === keyOf(text, language) ? next.audio : null;
      next = null;
      return ready ? ready.catch(() => request(text, language, signal)) : request(text, language, signal);
    },
  };
}
