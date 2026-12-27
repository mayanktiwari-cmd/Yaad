"use client";

import { Translate } from "./Translate";
import { Listen } from "./SpeechPlayer";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { DueReviewItem } from "@/lib/reviews-db";
import type { ReviewResult } from "@/lib/revision";

export function ReviseBoard() {
  const [due, setDue] = useState<DueReviewItem[]>([]);
  const [upcoming, setUpcoming] = useState<DueReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [skipBusy, setSkipBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadReviews() {
    try {
      const res = await fetch("/api/revise");
      const data = (await res.json()) as {
        due?: DueReviewItem[];
        upcoming?: DueReviewItem[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Could not load revisions.");
      setDue(data.due ?? []);
      setUpcoming(data.upcoming ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load revisions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/revise", { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as {
          due?: DueReviewItem[];
          upcoming?: DueReviewItem[];
          error?: string;
        };
        if (!res.ok) throw new Error(data.error ?? "Could not load revisions.");
        setDue(data.due ?? []);
        setUpcoming(data.upcoming ?? []);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load revisions.");
      })
      .finally(() => setLoading(false));
    window.addEventListener("yaad-memory-completed", loadReviews);
    return () => {
      controller.abort();
      window.removeEventListener("yaad-memory-completed", loadReviews);
    };
  }, []);

  async function handleOutcome(reviewId: string, result: ReviewResult) {
    setBusyId(reviewId);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch(`/api/revise/${encodeURIComponent(reviewId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ result }),
      });
      const data = (await res.json()) as { intervalDays?: number; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not update review.");
      setStatus(`Scheduled next review in ${data.intervalDays} days.`);
      await loadReviews();
      window.dispatchEvent(new Event("yaad-reviews-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update review.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSkipDemo() {
    setSkipBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/demo/skip", { method: "POST" });
      const data = (await res.json()) as { updatedCount?: number; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not skip demo ahead.");
      setStatus(
        data.updatedCount && data.updatedCount > 0
          ? `Demo: moved ${data.updatedCount} sample note(s) to due today.`
          : "Load the sample demo on Read first to preview time-skip reviews.",
      );
      await loadReviews();
      window.dispatchEvent(new Event("yaad-reviews-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not skip demo ahead.");
    } finally {
      setSkipBusy(false);
    }
  }

  const hasDemoUpcoming = upcoming.some((u) => u.isDemo);

  return (
    <div className="stack">
      <div className="card row-between">
        <div>
          <strong className="small-title">Simple interval rule</strong>
          <p className="hint" style={{ marginTop: "0.2rem" }}>
            Accepted notes start at 2 days, then step through 3, 7, 14, and 30 days.
          </p>
        </div>
        {hasDemoUpcoming && (
          <button
            type="button"
            className="secondary-btn"
            onClick={handleSkipDemo}
            disabled={skipBusy}
          >
            {skipBusy ? "Skipping..." : "Skip ahead 3 days (Demo)"}
          </button>
        )}
      </div>

      {status && <p className="success">{status}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {loading && (
        <div className="card">
          <p className="status">Loading due notes...</p>
        </div>
      )}

      {!loading && (
        <>
          <h2 className="result-title">Notes due today ({due.length})</h2>
          {due.length === 0 ? (
            <div className="card">
              <p className="material-snippet">
                No notes due right now. Your memory challenges appear above.
              </p>
            </div>
          ) : (
            due.map((item) => (
              <article key={item.reviewId} className="card stack">
                <div className="row-between">
                  <h3 className="material-title">{item.title}</h3>
                  <span className="pill">{item.intervalDays}d rule</span>
                </div>
                <p className="material-snippet">{item.body}</p>
                <Listen label="Listen to note" text={item.body} />
                <Translate text={item.body} />
                {item.sourceQuote && item.sourceQuote !== item.body && (
                  <blockquote className="quote">“{item.sourceQuote}”</blockquote>
                )}
                <div className="btn-row">
                  <button
                    type="button"
                    className="chip-btn"
                    disabled={busyId === item.reviewId}
                    onClick={() => handleOutcome(item.reviewId, "strong")}
                  >
                    Strong (next step)
                  </button>
                  <button
                    type="button"
                    className="chip-btn"
                    disabled={busyId === item.reviewId}
                    onClick={() => handleOutcome(item.reviewId, "partly")}
                  >
                    Partly (same)
                  </button>
                  <button
                    type="button"
                    className="chip-btn"
                    disabled={busyId === item.reviewId}
                    onClick={() => handleOutcome(item.reviewId, "wrong")}
                  >
                    Wrong (back to 2d)
                  </button>
                </div>
              </article>
            ))
          )}

          {upcoming.length > 0 && (
            <div className="stack">
              <h2 className="result-title">Upcoming ({upcoming.length})</h2>
              {upcoming.map((item) => (
                <div key={item.reviewId} className="card row-between">
                  <div>
                    <strong className="small-title">{item.title}</strong>
                    <p className="hint" style={{ marginTop: "0.2rem" }}>
                      Due {new Date(item.dueAt).toLocaleDateString()} · {item.intervalDays}d interval
                    </p>
                  </div>
                  {item.materialId && (
                    <Link href={`/read?id=${encodeURIComponent(item.materialId)}`} className="inline-link">
                      Open
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
