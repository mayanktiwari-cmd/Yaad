"use client";

import { useEffect, useState } from "react";
import { noteRequest } from "@/lib/note-request";
import type { Assessment } from "@/lib/teach";
import { Listen } from "./SpeechPlayer";
import { VoiceInput } from "./VoiceInput";

const labels = { covered: "Covered", missed: "Missed", uncertain: "Needs a check" };

export function TeachBack({ id }: { id: string }) {
  useEffect(() => {
    if (location.hash === "#teach") document.getElementById("teach")?.scrollIntoView();
  }, []);
  const [ready, setReady] = useState(false);
  const [partial, setPartial] = useState(false);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [answer, setAnswer] = useState("");
  const [schedule, setSchedule] = useState(true);
  const [result, setResult] = useState<Assessment | null>(null);
  const [error, setError] = useState("");
  const covered = result?.items.filter((item) => item.result === "covered").length ?? 0;

  async function submit() {
    if (busy || speaking) return;
    setBusy(true);
    setError("");
    try {
      const init = {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(ready ? { step: "check", answer, schedule } : { step: "start" }),
      };
      const url = `/api/materials/${id}/teach`;
      if (!ready) {
        const data = await noteRequest<{ partial: boolean }>(url, "Couldn’t prepare this lesson. Try again.", init);
        setPartial(data.partial);
        setReady(true);
      } else {
        setResult(await noteRequest<Assessment>(url, "Couldn’t check your explanation. Try again.", init));
        window.dispatchEvent(new Event("yaad-reviews-changed"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="teach" className="card stack teach" aria-label="Teach it back">
      <div className="row-between">
        <div>
          <h2 className="result-title">Teach it back</h2>
          <p>Close the text and explain the main ideas as if you were teaching a friend.</p>
        </div>
        {!ready && <button className="send-btn" disabled={busy} onClick={submit}>
          {busy ? "Finding key ideas…" : "Start practice"}
        </button>}
      </div>
      {partial && <small>This practice covers the first 12,000 characters.</small>}
      {result && <div className="stack" data-selectable="feedback">
        <strong role="status">{covered} of {result.items.length} {result.items.length === 1 ? "selected idea" : "selected ideas"} covered</strong>
        <progress value={covered} max={result.items.length} aria-label="Ideas covered" />
        {result.items.map((item) => <details key={item.quote}>
          <summary><strong className={item.result}>{labels[item.result]}</strong> {item.title}</summary>
          {item.idea !== item.quote && <p>{item.idea}</p>}
          <blockquote className="quote">{item.quote}</blockquote>
        </details>)}
        {result.scheduled > 0 && <span>{result.scheduled} missed {result.scheduled === 1 ? "idea is" : "ideas are"} in revision. First review after two days.</span>}
        {result.followUp ? <div className="subcard">
          <strong>Try this follow-up</strong><p>{result.followUp}</p>
          <Listen text={result.followUp} label="Listen to follow-up" />
        </div> : <span>The follow-up is unavailable. Review the quotes and try again.</span>}
      </div>}
      {ready && <>
        <label className="field-label">{result ? "Improve your explanation" : "Your explanation"}
          <textarea className="text-input" rows={4} maxLength={2500} value={answer}
            disabled={busy || speaking} placeholder="Speak or type what you remember…"
            onChange={(e) => setAnswer(e.target.value)} />
        </label>
        <label className="schedule"><input type="checkbox" checked={schedule} disabled={busy}
          onChange={(event) => setSchedule(event.target.checked)} /> Save missed ideas to my revision queue</label>
        {answer.length > 2500 && <span role="alert">Shorten your explanation to 2,500 characters.</span>}
        <div className="row-between">
          <VoiceInput disabled={busy} onBusy={setSpeaking}
            onText={(text) => setAnswer((before) => [before, text].filter(Boolean).join(" "))} />
          <button className="send-btn" disabled={busy || speaking || answer.trim().length < 3 || answer.length > 2500}
            onClick={submit}>{busy ? "Checking…" : result ? "Check again" : "Check explanation"}</button>
        </div>
      </>}
      {error && <span className="error" role="alert">{error}</span>}
    </section>
  );
}
