"use client";

import { useRef, useState } from "react";
import { noteRequest } from "@/lib/note-request";
import type { Lesson } from "@/lib/search";
import { Listen } from "./SpeechPlayer";
import { VoiceInput } from "./VoiceInput";
import { Translate } from "./Translate";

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
      const data = await noteRequest<Lesson>("/api/learn", "Web search unavailable. Please try again.", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ topic, materialId }),
      });
      setResult(data);
      requestAnimationFrame(() => output.current?.focus());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search unavailable.");
    } finally {
      setBusy(false);
    }
  }

  const spoken = result?.steps.map((step) => step.text).join("\n") ?? "";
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
          {busy ? "Searching…" : "Search and teach"}
        </button>
      </div>
    </form>
    <small>Only this question goes to Tavily. Avoid private details. {materialId && "Sarvam also sees the beginning of your reading to relate the answer to it."}</small>
    {topic.length > 300 && <span role="alert">Shorten your question to 300 characters.</span>}
    {error && <span className="error" role="alert">{error}</span>}
    {result && <div className="card stack" ref={output} tabIndex={-1}>
      {spoken ? <>
        <h2 className="result-title">Your web lesson</h2>
        {result.steps.map((step, i) => <div key={i}>
          <p data-selectable="web">{step.text}</p>
          <a className="inline-link" href={result.sources[step.source - 1].url} target="_blank" rel="noopener noreferrer">
            [{step.source}] {result.sources[step.source - 1].title} ↗
          </a>
        </div>)}
        <Listen label="Listen to lesson" text={spoken} />
        <Translate text={spoken} />
      </> : <p>Sources found, but Yaad couldn’t produce a cited lesson. Read the excerpts below.</p>}
      <h3>Web sources</h3>
      <small>Check the excerpts against the explanation. The model can make mistakes.</small>
      {result.sources.map((source, index) => <details key={source.url} open={!spoken}>
        <summary>[{index + 1}] {new URL(source.url).hostname}</summary>
        <a href={source.url} className="inline-link" target="_blank" rel="noopener noreferrer">{source.title} ↗</a>
        <p>{source.excerpt}</p>
      </details>)}
    </div>}
  </div>;
}
