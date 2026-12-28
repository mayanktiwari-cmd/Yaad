"use client";

import { Listen } from "./SpeechPlayer";
import { VoiceInput } from "./VoiceInput";

import { useEffect, useState } from "react";
import type { QuestionItem } from "@/lib/quiz-db";
import type { PointResult } from "@/lib/sarvam/grade";

const pointLabels = { covered: "Covered", missed: "Missed", uncertain: "Needs a check" };

interface GradeView {
  attemptId: string;
  score: 0 | 1 | 2 | 3;
  isNotSure: boolean;
  topProbability: number;
  referenceAnswer: string;
  sourceQuote: string;
  points: PointResult[];
  selfGraded?: boolean;
}

export function QuizPanel({ materialId }: { materialId: string }) {
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [grades, setGrades] = useState<Record<string, GradeView>>({});
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [droppedNotice, setDroppedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/materials/${encodeURIComponent(materialId)}/quiz`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as { questions?: QuestionItem[] };
        if (res.ok) setQuestions(data.questions ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [materialId]);

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    setDroppedNotice(null);
    try {
      const res = await fetch(`/api/materials/${encodeURIComponent(materialId)}/quiz`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        questions?: QuestionItem[];
        droppedCount?: number;
        error?: string;
      };
      if (!res.ok || !data.questions) {
        throw new Error(data.error ?? "Could not generate quiz.");
      }
      setQuestions(data.questions);
      if ((data.droppedCount ?? 0) > 0) {
        setDroppedNotice(
          `${data.droppedCount} ungrounded question(s) were dropped by the quote check.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate quiz.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleGrade(questionId: string) {
    setGradingId(questionId);
    setError(null);
    try {
      const res = await fetch(`/api/materials/${encodeURIComponent(materialId)}/grade`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ questionId, answer: answers[questionId] ?? "" }),
      });
      const data = (await res.json()) as GradeView & { error?: string };
      if (!res.ok || typeof data.score !== "number") {
        throw new Error(data.error ?? "Could not grade answer.");
      }
      setGrades((prev) => ({ ...prev, [questionId]: data }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not grade answer.");
    } finally {
      setGradingId(null);
    }
  }

  async function handleSelfGrade(questionId: string, attemptId: string, score: 0 | 1 | 2 | 3) {
    try {
      const res = await fetch(`/api/attempts/${encodeURIComponent(attemptId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ score }),
      });
      if (!res.ok) return;
      setGrades((prev) => {
        const cur = prev[questionId];
        if (!cur) return prev;
        return {
          ...prev,
          [questionId]: { ...cur, score, isNotSure: false, selfGraded: true },
        };
      });
    } catch {
      setError("Could not save your self-grade.");
    }
  }

  return (
    <section className="card stack" aria-label="Recall quiz">
      <div className="row-between">
        <div>
          <h2 className="result-title">Recall quiz</h2>
          <p className="hint" style={{ marginTop: "0.2rem" }}>
            3 quote-verified questions graded 0–3 by Sarvam Prism.
          </p>
        </div>
        {!loading && questions.length === 0 && (
          <button
            type="button"
            className="secondary-btn"
            onClick={handleGenerate}
            disabled={generating}
          >
            {generating ? "Generating..." : "Create 3-question quiz"}
          </button>
        )}
      </div>

      {droppedNotice && <p className="hint">{droppedNotice}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {questions.map((q, index) => {
        const result = grades[q.id];
        return (
          <div key={q.id} className="subcard stack">
            <p className="small-title">
              Q{index + 1}. {q.promptText}
            </p>
            <div className="voice-row">
              <Listen label="Listen to question" text={q.promptText} />
              <VoiceInput disabled={!!speaking || gradingId === q.id}
                onBusy={(busy) => setSpeaking(busy ? q.id : null)}
                onText={(text) => setAnswers((prev) => ({
                  ...prev, [q.id]: [prev[q.id], text].filter(Boolean).join(" "),
                }))} />
            </div>
            <textarea
              aria-label={`Answer ${index + 1}`}
              maxLength={1500}
              className="text-input"
              rows={2}
              value={answers[q.id] ?? ""}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
              placeholder="Type what you remember (empty scores 0 without calling AI)..."
            />
            {(answers[q.id]?.length ?? 0) > 1500 && <p className="error">Shorten your answer to 1,500 characters.</p>}
            <button
              type="button"
              className="secondary-btn"
              onClick={() => handleGrade(q.id)}
              disabled={gradingId === q.id || speaking === q.id || (answers[q.id]?.length ?? 0) > 1500}
            >
              {gradingId === q.id ? "Grading..." : "Check answer"}
            </button>

            {result && (
              <div className="stack">
                <p className="success">
                  {result.isNotSure
                    ? `Not sure (${Math.round(result.topProbability * 100)}% top prob) — compare and grade yourself:`
                    : `Score: ${result.score} / 3${result.selfGraded ? " (self-graded)" : ""}`}
                </p>
                <ul className="points">
                  {result.points.map(({ text, result: covered }) => (
                    <li key={text}><strong className={covered}>{pointLabels[covered]}</strong> {text}</li>
                  ))}
                </ul>
                <p className="material-snippet">
                  <strong>Reference:</strong> {result.referenceAnswer}
                </p>
                <blockquote className="quote">Source: “{result.sourceQuote}”</blockquote>
                {result.isNotSure && (
                  <div className="btn-row">
                    {([0, 1, 2, 3] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="chip-btn"
                        onClick={() => handleSelfGrade(q.id, result.attemptId, s)}
                      >
                        Mark {s}/3
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
