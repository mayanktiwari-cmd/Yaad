"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { noteRequest } from "@/lib/note-request";
import { learnerText, type Assessment } from "@/lib/teach";
import { LiveTutor } from "./LiveTutor";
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
  const [rounds, setRounds] = useState<{ answer: string; feedback: Assessment }[]>([]);
  const [finished, setFinished] = useState(false);
  const result = rounds.at(-1)?.feedback;
  const remaining = 2500 - learnerText(rounds, "").length;
  const done = finished || rounds.length >= 3 || remaining < 3;
  const [error, setError] = useState("");
  const covered = result?.items.filter((item) => item.result === "covered").length ?? 0;

  async function submit() {
    if (busy || speaking) return;
    setBusy(true);
    setError("");
    try {
      const init = {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(ready ? { step: "check", answer: learnerText(rounds, answer), schedule, final: rounds.length === 2 || remaining - answer.trim().length < 4 } : { step: "start" }),
      };
      const url = `/api/materials/${id}/teach`;
      if (!ready) {
        const data = await noteRequest<{ partial: boolean }>(url, "Couldn’t prepare this lesson. Try again.", init);
        setPartial(data.partial);
        setReady(true);
      } else {
        const feedback = await noteRequest<Assessment>(url, "Couldn’t check your explanation. Try again.", init);
        setRounds([...rounds, { answer, feedback }]);
        setAnswer("");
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
      {ready && <strong aria-live="polite">{done ? "Session recap" : `Round ${rounds.length + 1} of 3`}</strong>}
      {rounds.length > 0 && <details open={done}>
        <summary>Ideas covered by round · {rounds.map(({ feedback }) =>
          feedback.items.filter((item) => item.result === "covered").length).join(" → ")}</summary>
        {rounds.map((turn, index) => <div className="subcard" key={index}>
          <strong>{rounds[index - 1]?.feedback.followUp ?? "Explain the main ideas"}</strong>
          <p>{turn.answer}</p>
        </div>)}
      </details>}
      {result && <div className="stack" data-selectable="feedback">
        <strong role="status">{covered} of {result.items.length} {result.items.length === 1 ? "selected idea" : "selected ideas"} covered</strong>
        <progress value={covered} max={result.items.length} aria-label="Ideas covered" />
        {result.items.map((item) => <details key={item.quote}>
          <summary><strong className={item.result}>{labels[item.result]}</strong> {item.title}</summary>
          {item.idea !== item.quote && <p>{item.idea}</p>}
          <blockquote className="quote">{item.quote}</blockquote>
        </details>)}
        {result.recallDue && <Link className="inline-link" href="/revise">
          24-hour memory challenge · {new Date(result.recallDue).toLocaleString()} → Revise
        </Link>}
        {result.scheduled > 0 && <span>{result.scheduled} missed {result.scheduled === 1 ? "idea is" : "ideas are"} in revision. First review after two days.</span>}
        {!done && (result.followUp ? <div className="subcard">
          <strong>Try this follow-up</strong><p>{result.followUp}</p>
          <Listen text={result.followUp} label="Listen to follow-up" />
        </div> : <span>The follow-up is unavailable. Review the quotes and try again.</span>)}
      </div>}
      {ready && !done && <>
        <LiveTutor materialId={id} disabled={busy || speaking} onBusy={setSpeaking}
          onDone={(spoken) => { if (spoken) setAnswer((before) => [before, spoken].filter(Boolean).join(" ").slice(0, remaining)); }} />
        <label className="field-label">{result ? `Add to your explanation · ${remaining} characters left` : "Your explanation"}
          <textarea className="text-input" rows={4} maxLength={remaining} value={answer}
            disabled={busy || speaking} placeholder="Speak or type what you remember…"
            onChange={(e) => setAnswer(e.target.value)} />
        </label>
        <label className="schedule"><input type="checkbox" checked={schedule} disabled={busy}
          onChange={(event) => setSchedule(event.target.checked)} /> Schedule a 24-hour memory challenge and save missed ideas to Revise</label>
        {answer.length > remaining && <span role="alert">Shorten your reply to {remaining} characters.</span>}
        <div className="row-between">
          <VoiceInput disabled={busy} onBusy={setSpeaking}
            onText={(text) => setAnswer((before) => [before, text].filter(Boolean).join(" "))} />
          <button className="send-btn" disabled={busy || speaking || answer.trim().length < 3 || answer.length > remaining}
            onClick={submit}>{busy ? "Checking…" : result ? "Check again" : "Check explanation"}</button>
        </div>
        {result && <button className="secondary-btn" disabled={busy || speaking} onClick={() => setFinished(true)}>Finish session</button>}
      </>}
      {done && <button className="secondary-btn" onClick={() => {
        setFinished(false);
        setAnswer("");
        setRounds([]);
        setError("");
      }}>Practice again</button>}
      {error && <span className="error" role="alert">{error}</span>}
    </section>
  );
}
