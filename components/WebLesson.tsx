"use client";

import { useRef, useState } from "react";
import type { WebContext } from "@/lib/search";
import { ChatAnswer, DraftAnswer } from "./ChatAnswer";
import { useAnswerStream } from "./useAnswerStream";
import { VoiceInput } from "./VoiceInput";
import { QuestionField } from "./QuestionField";
import type { Language } from "@/lib/languages";
import type { ReplyLocale } from "@/lib/reply-language";
import { AnswerLanguage, useAnswerLanguage, type AnswerChoice } from "./AnswerLanguage";

type Lesson = { answer: string; web?: WebContext; locale?: ReplyLocale };

export function LearnAnything() {
  const choice = useAnswerLanguage();
  return <WebLesson choice={choice} />;
}

export function WebLesson({ materialId, choice }: { materialId?: string; choice: AnswerChoice }) {
  const [topic, setTopic] = useState("");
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
        { topic, materialId, language: choice.language, spoken });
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
      <div className="chat-heading">
        <h2><label htmlFor="lesson-input">{materialId ? "Related question" : "Ask Yaad"}</label></h2>
        <AnswerLanguage choice={choice} label="Lesson language" disabled={busy || recording} />
      </div>
      <QuestionField id="lesson-input" label="Search topic" value={topic} limit={300} disabled={busy || recording}
        placeholder="Type your question here…" onChange={text => {
          setTopic(text);
          if (!text) setSpoken(undefined);
        }} />
      <div className="row-between">
        <VoiceInput disabled={busy} onBusy={setRecording} onText={(text, code) => {
          setSpoken(code);
          setTopic((old) => [old, text].filter(Boolean).join(" "));
        }} />
        {busy && !draft.checking
          ? <button key="stop" type="button" className="send-btn" onClick={stop}>Stop</button>
          : <button key="send" className="send-btn" disabled={busy || recording || topic.trim().length < 3 || topic.length > 300}>
            Search and teach
          </button>}
      </div>
      <small>Only your question goes to Tavily. Avoid private details. {materialId && "Sarvam also sees the beginning of your reading to relate the answer to it."}</small>
    </form>
    {error && <span className="error" role="alert">{error}</span>}
    {busy && <div className="card"><DraftAnswer draft={draft} /></div>}
    {result && <div className="card stack" ref={output} tabIndex={-1}>
      <h2 className="result-title">Answer from Sarvam 105B</h2>
      <ChatAnswer text={result.answer} web={result.web} locale={result.locale} lesson />
    </div>}
  </div>;
}
