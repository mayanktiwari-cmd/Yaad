"use client";

import { useEffect, useState } from "react";
import type { Identity } from "@/lib/identity";
import { isLanguage, type Language } from "@/lib/languages";
import { noteRequest } from "@/lib/note-request";
import { LanguageSelect } from "./LanguageSelect";

// The server also resolves omitted preferences. A question can go out immediately,
// even if the profile is slow. A late response never replaces an explicit choice.
export function useAnswerLanguage() {
  const [saved, setSaved] = useState<Language | null>();
  const [override, choose] = useState<Language | null>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    noteRequest<{ identity: Identity | null }>("/api/identity", "Couldn’t load the answer language.", { signal })
      .then(({ identity }) => {
        const code = identity?.answer_language;
        if (!signal.aborted) setSaved(isLanguage(code) ? code : null);
      })
      .catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  return { language: override === undefined ? saved : override, choose, failed };
}

export type AnswerChoice = ReturnType<typeof useAnswerLanguage>;

export function AnswerLanguage({ choice, disabled, label = "Answer language" }: {
  choice: AnswerChoice; disabled: boolean; label?: string;
}) {
  const { language, choose, failed } = choice;
  return <label className="reply-language"><span>Answer in</span>
    <LanguageSelect label={label} value={language ?? ""} disabled={disabled} onChange={choose}
      auto={{ label: language === undefined ? "Profile default" : "Match input", reset: () => choose(null) }} />
    {failed && language === undefined && <small role="status">Couldn’t load your preference. Choose a language here.</small>}
  </label>;
}
