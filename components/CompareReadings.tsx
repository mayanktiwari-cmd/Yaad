import { useState } from "react";
import { ChatAnswer, DraftAnswer } from "./ChatAnswer";
import { useAnswerStream } from "./useAnswerStream";

export function CompareReadings({ ids }: { ids: string[] }) {
  const [answer, setAnswer] = useState("");
  const { draft, stream } = useAnswerStream();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function compare() {
    setBusy(true);
    setError("");
    setAnswer("");
    try {
      const result = await stream<{ answer: string }>("/api/workspace", "Couldn’t compare readings.", ids);
      if (result) setAnswer(result.answer);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t compare readings.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="card stack">
    <div className="row-between">
      <small>Uses the first 4,500 characters of each reading.</small>
      <button className="send-btn" disabled={busy || ids.length < 2} onClick={compare}>
        {busy ? "Comparing…" : `Compare readings (${ids.length}/3)`}
      </button>
    </div>
    {error && <p role="alert">{error}</p>}
    {busy && <DraftAnswer draft={draft} />}
    {answer && <ChatAnswer text={answer} />}
  </section>;
}
