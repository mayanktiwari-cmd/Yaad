"use client";

import { noteRequest } from "@/lib/note-request";
import { useEffect, useRef, useState } from "react";
import type { WebContext } from "@/lib/search";
import { ChatAnswer, DraftAnswer } from "./ChatAnswer";
import { useAnswerStream } from "./useAnswerStream";
import { VoiceInput } from "./VoiceInput";
import { QuestionField } from "./QuestionField";
import type { Language } from "@/lib/languages";
import type { ReplyLocale } from "@/lib/reply-language";
import { AnswerLanguage, useAnswerLanguage, type AnswerChoice } from "./AnswerLanguage";

const latest = "/api/learn/latest";
type Lesson = { topic: string; answer: string; web?: WebContext; locale?: ReplyLocale };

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

  const [saving, setSaving] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    if (materialId) return;
    const controller = new AbortController();
    noteRequest<{ lesson: Lesson | null }>(latest, "Couldn’t restore your last lesson.", { signal: controller.signal })
      .then(({ lesson }) => {
        if (!started.current && !controller.signal.aborted) setResult(lesson);
      })
      .catch(() => {
        if (!started.current && !controller.signal.aborted) setError("Couldn’t restore your last lesson. You can still ask a question.");
      });
    return () => controller.abort();
  }, [materialId]);

  async function remember(lesson: Lesson | null) {
    setSaving(true);
    setError("");
    try {
      await noteRequest(latest, "Lesson storage unavailable.", {
        method: lesson ? "PUT" : "DELETE", headers: { "content-type": "application/json" },
        body: lesson ? JSON.stringify(lesson) : undefined,
      });
      if (!lesson) setResult(null);
    } catch {
      setError(lesson ? "This answer couldn’t be saved. Copy it before leaving." : "Couldn’t clear your last lesson.");
    } finally {
      setSaving(false);
    }
  }

  async function search() {
    if (busy || saving || recording || topic.trim().length < 3 || topic.length > 300) return;
    started.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await stream<Omit<Lesson, "topic">>("/api/learn", "Couldn’t answer just now. Please try again.",
        { topic, materialId, language: choice.language, spoken });
      if (!data) return;
      const lesson = { ...data, topic: topic.trim() };
      setResult(lesson);
      if (!materialId) void remember(lesson);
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
          : <button key="send" className="send-btn" disabled={busy || saving || recording || topic.trim().length < 3 || topic.length > 300}>
            Search and teach
          </button>}
      </div>
      <small>Only your question goes to Tavily. Avoid private details. {materialId ? "Sarvam also sees the beginning of your reading to relate the answer to it." : "Your latest completed lesson is saved here."}</small>
    </form>
    {error && <span className="error" role="alert">{error}</span>}
    {busy && <div className="card"><DraftAnswer draft={draft} /></div>}
    {!busy && result && <div className="card stack" ref={output} tabIndex={-1}>
      <h2 className="result-title">Answer from Sarvam 105B</h2>
      <strong dir="auto">{result.topic}</strong>
      <ChatAnswer text={result.answer} web={result.web} locale={result.locale} lesson />
      {!materialId && <button className="clear-btn" disabled={saving} onClick={() => void remember(null)}>Clear saved lesson</button>}
    </div>}
  </div>;
}
