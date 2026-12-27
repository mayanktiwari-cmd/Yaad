"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { coverageSummary, type Challenge, type MemoryQueue } from "@/lib/memory";
import { noteRequest } from "@/lib/note-request";
import { VoiceInput } from "./VoiceInput";
import { usePlayback } from "./SpeechPlayer";

function Recall({ item, onClose }: { item: Challenge; onClose: (completed: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [answer, setAnswer] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function submit() {
    if (busy || speaking) return;
    setBusy(true);
    setError("");
    try {
      await noteRequest(`/api/materials/${item.id}/teach`, "Couldn’t confirm your score. Check Revise before retrying.", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ step: "recall", answer }),
      });
      onClose(true);
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : "Please try again.");
    }
  }

  return <dialog className="memory-dialog" ref={dialog} aria-labelledby="recall-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(false); }}>
    <div className="stack">
      <h2 id="recall-title">{item.title}</h2>
      <p>Explain the main ideas from memory. Review your answer before sending. You get one scored attempt.</p>
      <label className="field-label">What do you remember?
        <textarea className="text-input" rows={5} value={answer} maxLength={2500}
          disabled={busy || speaking} onChange={event => setAnswer(event.target.value)} />
      </label>
      <VoiceInput disabled={busy} onBusy={setSpeaking}
        onText={text => setAnswer(previous => [previous, text].filter(Boolean).join(" "))} />
      {answer.length > 2500 && <span role="alert">Shorten your answer to 2,500 characters.</span>}
      {error && <p role="alert" className="error">{error}</p>}
      <div className="row-between">
        <button className="secondary-btn" disabled={busy} onClick={() => onClose(false)}>Cancel</button>
        <button className="send-btn" disabled={busy || speaking || answer.trim().length < 3 || answer.length > 2500}
          onClick={submit}>{busy ? "Checking…" : "Check my recall"}</button>
      </div>
    </div>
  </dialog>;
}

function Comparison({ item }: { item: Challenge }) {
  const { baseline, scores } = item;
  if (!baseline || !scores) return null;
  const labels = { covered: "Covered", missed: "Missed", uncertain: "Needs a check" };
  return <details className="subcard">
    <summary>{item.title} · {coverageSummary(baseline)} → {coverageSummary(scores)}</summary>
    <p>First explanation → Recall on {new Date(item.finished ?? item.due).toLocaleDateString()}</p>
    {scores.map((score, i) => <p key={i}><strong>{score.title}</strong><br />
      {labels[baseline[i].result]} → {labels[score.result]}</p>)}
    {scores.some(s => s.result === "missed") && <p>Missed ideas are in your spaced reviews. Existing dates stay the same.</p>}
    <Link className="inline-link" href={"/read?id=" + item.id + "#teach"}>Review the reading</Link>
  </details>;
}

export function MemoryChallenge({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<MemoryQueue>();
  const [active, setActive] = useState<Challenge>();
  const [refresh, setRefresh] = useState(0);
  const [failed, setFailed] = useState(false);
  const { stop } = usePlayback();

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const reload = () => {
      setRefresh(value => value + 1);
      window.dispatchEvent(new Event("yaad-reviews-changed"));
    };
    noteRequest<MemoryQueue>("/api/revise?view=memory", "Challenge unavailable.", { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return;
        setQueue(data);
        setFailed(false);
        if (data.next) timer = setTimeout(reload, Math.max(1000, Date.parse(data.next) - Date.parse(data.now) + 250));
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => { controller.abort(); clearTimeout(timer); };
  }, [refresh]);

  const pending = queue?.items.filter(item => !item.finished) ?? [];
  const completed = queue?.items.filter(item => item.finished) ?? [];
  return <>
  <section id="memory" className="card stack">
    <h2 className="result-title">24-hour memory challenge</h2>
    {failed ? <button className="secondary-btn" onClick={() => setRefresh(n => n + 1)}>Retry loading challenges</button>
      : !queue ? <p role="status">Checking your schedule…</p>
      : !pending.length ? <p>Complete Teach it back with revision enabled on a new reading to start a challenge.</p>
      : <p>Recall the reading before opening your notes. Speak or type your answer.</p>}
    {pending.map(item => <div className="row-between" key={item.id}>
      <strong>{item.title}</strong>
      {item.ready ? <button className="send-btn" onClick={() => { stop(); setActive(item); }}>Start challenge</button>
        : <span>Unlocks {new Date(item.due).toLocaleString()}</span>}
    </div>)}
    {completed.length > 0 && <h3 aria-live="polite">Ideas covered · First try → Later recall</h3>}
    {completed.map(item => <Comparison key={item.id} item={item} />)}
    {active && <Recall item={active} onClose={saved => {
      setActive(undefined);
      if (saved) {
        window.dispatchEvent(new Event("yaad-memory-completed"));
        setRefresh(n => n + 1);
        window.dispatchEvent(new Event("yaad-reviews-changed"));
      }
    }} />}
  </section>
  {queue?.ready ? <details className="card">
    <summary>Show spaced reviews · May reveal answers</summary>
    {children}
  </details> : (queue || failed) && children}
  </>;
}
