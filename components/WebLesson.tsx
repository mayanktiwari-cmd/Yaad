"use client";

import { useRef, useState } from "react";
import type { WebContext } from "@/lib/search";
import { ChatAnswer, DraftAnswer } from "./ChatAnswer";
import { useAnswerStream } from "./useAnswerStream";
import { VoiceInput } from "./VoiceInput";
import type { Language } from "@/lib/languages";
import type { ReplyLocale } from "@/lib/reply-language";
import { LanguageSelect } from "./LanguageSelect";

type Lesson = { answer: string; web?: WebContext; locale?: ReplyLocale };

export function WebLesson({ materialId }: { materialId?: string }) {
  const [topic, setTopic] = useState("");
  const [language, setLanguage] = useState<Language | "">("");
  const [spoken, setSpoken] = useState<Language>();
  const [result, setResult] = useState<Lesson | null>(null);
  const { draft, stream, stop } = useAnswerStream();
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const output = useRef<HTMLDivElement>(null);

  async function search() {
    if (busy || recording || topic.trim().length < 3 || topic.length > 300) return;
    setBusy(true);
    setResult(null);
    setError("");
    try {
      const data = await stream<Lesson>("/api/learn", "Couldn’t answer just now. Please try again.",
        { topic, materialId, language: language || undefined, spoken });
      if (!data) return;
      setResult(data);
      requestAnimationFrame(() => output.current?.focus());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t answer just now.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="stack web-lesson">
    <form className="composer" onSubmit={(e) => { e.preventDefault(); void search(); }}>
      <div className="composer-row">
        <textarea aria-label="Search topic" rows={2} value={topic} maxLength={300} disabled={busy || recording} dir="auto"
          placeholder="Why does the sky turn orange at sunset?"
          onChange={(event) => {
            setTopic(event.target.value);
            if (!event.target.value) setSpoken(undefined);
          }} />
      </div>
      <label className="reply-language">Answer in
        <LanguageSelect label="Lesson language" value={language} disabled={busy || recording} onChange={setLanguage}
          auto={{ label: "Match my question", reset: () => setLanguage("") }} />
      </label>
      <div className="row-between">
        <VoiceInput disabled={busy} onBusy={setRecording} onText={(text, code) => {
          setSpoken(code);
          if (code && (!language || language === spoken)) setLanguage(code);
          setTopic((old) => [old, text].filter(Boolean).join(" "));
        }} />
        {busy && !draft.checking
          ? <button key="stop" type="button" className="send-btn" onClick={stop}>Stop</button>
          : <button key="send" className="send-btn" disabled={busy || recording || topic.trim().length < 3 || topic.length > 300}>
            Search and teach
          </button>}
      </div>
    </form>
    <small>Only this question goes to Tavily. Avoid private details. {materialId && "Sarvam also sees the beginning of your reading to relate the answer to it."}</small>
    {topic.length > 300 && <span role="alert">Shorten your question to 300 characters.</span>}
    {error && <span className="error" role="alert">{error}</span>}
    {busy && <div className="card"><DraftAnswer draft={draft} /></div>}
    {result && <div className="card stack" ref={output} tabIndex={-1}>
      <h2 className="result-title">Answer from Sarvam 105B</h2>
      <ChatAnswer text={result.answer} web={result.web} locale={result.locale} lesson />
    </div>}
  </div>;
}
