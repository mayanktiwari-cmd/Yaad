"use client";

import { useRef, useState } from "react";
import { noteRequest } from "@/lib/note-request";
import type { WebContext } from "@/lib/search";
import { ChatAnswer } from "./ChatAnswer";
import { VoiceInput } from "./VoiceInput";

type Lesson = { answer: string; web?: WebContext };

export function WebLesson({ materialId }: { materialId?: string }) {
  const [topic, setTopic] = useState("");
  const [result, setResult] = useState<Lesson | null>(null);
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
      const data = await noteRequest<Lesson>("/api/learn", "Couldn’t answer just now. Please try again.", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ topic, materialId }),
      });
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
        <textarea aria-label="Search topic" rows={2} value={topic} maxLength={300} disabled={busy || recording}
          placeholder="Why does the sky turn orange at sunset?"
          onChange={(event) => setTopic(event.target.value)} />
      </div>
      <div className="row-between">
        <VoiceInput disabled={busy} onBusy={setRecording} onText={(text) => setTopic((old) => [old, text].filter(Boolean).join(" "))} />
        <button className="send-btn" disabled={busy || recording || topic.trim().length < 3 || topic.length > 300}>
          {busy ? "Preparing your answer…" : "Search and teach"}
        </button>
      </div>
    </form>
    <small>Only this question goes to Tavily. Avoid private details. {materialId && "Sarvam also sees the beginning of your reading to relate the answer to it."}</small>
    {topic.length > 300 && <span role="alert">Shorten your question to 300 characters.</span>}
    {error && <span className="error" role="alert">{error}</span>}
    {result && <div className="card stack" ref={output} tabIndex={-1}>
      <h2 className="result-title">Answer from Sarvam 105B</h2>
      <ChatAnswer text={result.answer} web={result.web} lesson />
    </div>}
  </div>;
}
