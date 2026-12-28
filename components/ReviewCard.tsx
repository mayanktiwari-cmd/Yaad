import { useState } from "react";
import { noteRequest } from "@/lib/note-request";
import { recallCue } from "@/lib/recall";
import type { DueReviewItem } from "@/lib/reviews-db";
import type { ReviewResult } from "@/lib/revision";
import { Listen } from "./SpeechPlayer";
import { Translate } from "./Translate";
import { VoiceInput } from "./VoiceInput";

type Check = { score: number; suggested: ReviewResult | null };
const results: [ReviewResult, string][] = [
  ["strong", "Strong (next step)"], ["partly", "Partly (same)"], ["wrong", "Wrong (back to 2d)"],
];

// Recall comes first. The note appears only after an attempt or a choice to give up.
export function ReviewCard({ item, saving, onResult }: {
  item: DueReviewItem; saving: boolean; onResult: (result: ReviewResult) => void;
}) {
  const [answer, setAnswer] = useState("");
  const [shown, setShown] = useState(false);
  const [check, setCheck] = useState<Check>();
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const waiting = busy || speaking;

  async function submit() {
    if (waiting || answer.trim().length < 3) return;
    setBusy(true);
    setError("");
    try {
      setCheck(await noteRequest<Check>(`/api/revise/${item.reviewId}`, "Couldn’t check your answer. Try again or show the note.", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ answer }),
      }));
      setShown(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <article className="card stack">
    <div className="row-between">
      <h3 className="material-title">{shown ? item.title : recallCue(item.title, item.body)}</h3>
      <span className="pill">{item.intervalDays}d rule</span>
    </div>
    {!shown ? <>
      <label className="field-label">What do you remember?
        <textarea className="text-input" rows={3} maxLength={1500} dir="auto" value={answer} disabled={waiting}
          placeholder="Explain it in your own words before you look…" onChange={(event) => setAnswer(event.target.value)} />
      </label>
      <VoiceInput disabled={busy} onBusy={setSpeaking}
        onText={(text) => setAnswer((before) => [before, text].filter(Boolean).join(" ").slice(0, 1500))} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row-between">
        <button type="button" className="secondary-btn" disabled={waiting} onClick={() => setShown(true)}>I don’t remember</button>
        <button type="button" className="send-btn" disabled={waiting || answer.trim().length < 3} onClick={submit}>
          {busy ? "Checking…" : "Check my recall"}
        </button>
      </div>
    </> : <>
      {answer.trim() && <p className="hint" dir="auto"><strong>You said</strong> {answer}</p>}
      <p className="material-snippet">{item.body}</p>
      {item.sourceQuote && item.sourceQuote !== item.body && <blockquote className="quote">“{item.sourceQuote}”</blockquote>}
      <Listen label="Listen to note" text={item.body} />
      <Translate text={item.body} />
      <p role="status">{!check ? "How well did you know it?"
        : check.suggested ? `Prism scored your answer ${check.score} of 3. Choose the result you agree with.`
        : "Prism isn’t sure about this one. Compare your answer and choose."}</p>
      <div className="btn-row">
        {results.map(([result, label]) => <button key={result} type="button" disabled={saving}
          className={check?.suggested === result ? "chip-btn active" : "chip-btn"} onClick={() => onResult(result)}>
          {label}{check?.suggested === result && " · Suggested"}
        </button>)}
      </div>
    </>}
  </article>;
}
