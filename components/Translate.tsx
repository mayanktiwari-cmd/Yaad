"use client";

import { useEffect, useRef, useState } from "react";
import { languages, speechLanguage, type Language } from "@/lib/languages";
import { LanguageSelect } from "./LanguageSelect";
import { speechParts } from "@/lib/speech";
import { noteRequest } from "@/lib/note-request";
import { Listen } from "./SpeechPlayer";

export function Translate({ text, source }: { text: string; source?: Language }) {
  return <Translation key={text} text={text} initial={source ?? speechLanguage(text)} />;
}

function Translation({ text, initial }: { text: string; initial: Language }) {
  const [source, setSource] = useState(initial);
  const [language, setLanguage] = useState<Language>("hi-IN");
  const [output, setOutput] = useState("");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function run() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setError("");
    setOutput("");
    const parts = speechParts(text);
    try {
      for (const [index, part] of parts.entries()) {
        setProgress(`Translating ${index + 1} / ${parts.length}…`);
        const result = await noteRequest<{ text: string }>("/api/translate", "Translation failed. Try again.", {
          method: "POST", signal: controller.signal, headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: part, language, source }),
        });
        if (controller.signal.aborted) return;
        setOutput((prev) => [prev, result.text].filter(Boolean).join("\n"));
      }
    } catch (err) {
      setError(controller.signal.aborted ? "Translation stopped. The result may be incomplete."
        : err instanceof Error ? err.message : "Translation unavailable.");
    } finally {
      active.current = null;
      setProgress("");
    }
  }

  return <details className="translation" onToggle={(e) => {
    if (!e.currentTarget.open) active.current?.abort();
    else if (!output) {
      try {
        const saved = localStorage.getItem("yaad-language");
        setLanguage(languages.find((lang) => lang === saved && lang !== source)
          ?? (source === "hi-IN" ? "en-IN" : "hi-IN"));
      } catch { /* Browser storage is optional. */ }
    }
  }}>
    <summary>Translate</summary>
    <div className="voice-row">
      <label>From <LanguageSelect label="Translate from" value={source} disabled={!!progress}
        onChange={(next) => { setSource(next); setOutput(""); setError(""); }} /></label>
      <label>To <LanguageSelect label="Translate into" value={language} disabled={!!progress} onChange={(next) => {
        setLanguage(next);
        setOutput("");
        setError("");
        try { localStorage.setItem("yaad-language", next); } catch { /* Session only. */ }
      }} /></label>
      {progress ? <button type="button" onClick={() => active.current?.abort()}>Cancel</button>
        : <button type="button" disabled={!text.trim() || source === language} onClick={run}>Translate text</button>}
    </div>
    <small role="status">{progress}</small>
    {error && <p role="alert" className="error">{error}</p>}
    {source === language && <small>Choose a different target language.</small>}
    {output && <><p data-selectable="translation" lang={language} dir="auto">{output}</p>
      <Listen label="Listen to translation" language={language} text={output} /></>}
  </details>;
}
