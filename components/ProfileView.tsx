"use client";

import { clearBookmarks } from "@/lib/book";
import { clearTemporaryOriginal } from "@/lib/open-reading";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ProfileStats } from "@/lib/profile-stats";

function BarChart({
  title,
  buckets,
}: {
  title: string;
  buckets: Array<{ day: string; count: number }>;
}) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const width = 280;
  const height = 84;
  const barWidth = 28;
  const gap = 12;

  return (
    <div className="subcard stack">
      <strong className="small-title">{title}</strong>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label={title}
      >
        {buckets.map((b, i) => {
          const barH = Math.max(4, Math.round((b.count / max) * 52));
          const x = i * (barWidth + gap) + 4;
          const y = 60 - barH;
          return (
            <g key={b.day}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx={4}
                fill="var(--accent)"
                opacity={b.count === 0 ? 0.25 : 0.9}
              />
              <text x={x + barWidth / 2} y={76} textAnchor="middle" className="chart-label">
                {b.day.slice(5)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ProfileView() {
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletedMsg, setDeletedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reloadStats(signal?: AbortSignal) {
    try {
      const res = await fetch("/api/profile", { signal });
      const data = (await res.json()) as { stats?: ProfileStats; error?: string };
      if (!res.ok || !data.stats) throw new Error(data.error ?? "Could not load profile.");
      setStats(data.stats);
      setError(null);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Could not load profile.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/profile", { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as { stats?: ProfileStats; error?: string };
        if (!res.ok || !data.stats) throw new Error(data.error ?? "Could not load profile.");
        setStats(data.stats);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load profile.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  async function handleDeleteAll() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error ?? "Could not delete your data.");
      }
      const { bookScope } = await res.json() as { bookScope: string };
      let bookmarksCleared = true;
      try { clearBookmarks(bookScope); } catch { bookmarksCleared = false; }
      clearTemporaryOriginal();
      window.dispatchEvent(new Event("yaad-data-cleared"));
      setConfirmDelete(false);
      setDeletedMsg(bookmarksCleared ? "Your study data and bookmarks on this device were deleted. Your sign-in still works."
        : "Study data deleted. Clear site data in this browser to remove local bookmarks.");
      await reloadStats();
      window.dispatchEvent(new Event("yaad-reviews-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete your data.");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="card">
        <p className="status">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="stack">
      {deletedMsg && <p className="success">{deletedMsg}</p>}
      {error && (
        <div className="card">
          <p className="error" role="alert">
            {error}
          </p>
        </div>
      )}

      {stats && (
        <>
          <section className="card stack">
            <h2 className="result-title">Last 7 days</h2>
            <div className="graph-grid">
              <BarChart title="Pages & papers added" buckets={stats.pagesByDay} />
              <BarChart title="Notes created" buckets={stats.notesByDay} />
            </div>
          </section>

          <section className="card stack">
            <h2 className="result-title">Idea memory & revisions</h2>
            <div className="stat-row">
              <div className="stat-box">
                <span className="stat-num">{stats.health.strong}</span>
                <span className="stat-lbl">Strong</span>
              </div>
              <div className="stat-box">
                <span className="stat-num">{stats.health.shaky}</span>
                <span className="stat-lbl">Shaky</span>
              </div>
              <div className="stat-box">
                <span className="stat-num">{stats.health.forgotten}</span>
                <span className="stat-lbl">Forgotten</span>
              </div>
              <div className="stat-box">
                <span className="stat-num">
                  {stats.revisionsDone} / {stats.revisionsDue}
                </span>
                <span className="stat-lbl">Done / Due</span>
              </div>
            </div>
          </section>

          <section className="card stack">
            <h2 className="result-title">3 weakest ideas</h2>
            {stats.weakestIdeas.length === 0 ? (
              <p className="material-snippet">
                No scheduled ideas yet. Accept an AI note from Side chat to start tracking.
              </p>
            ) : (
              stats.weakestIdeas.map((idea) => (
                <div key={idea.noteId} className="subcard row-between">
                  <div>
                    <strong className="small-title">{idea.title}</strong>
                    <p className="hint" style={{ marginTop: "0.2rem" }}>
                      {idea.lastResult ? `Last: ${idea.lastResult}` : "Not reviewed yet"} ·{" "}
                      {idea.intervalDays}d interval
                    </p>
                  </div>
                  <Link href="/revise" className="secondary-btn">
                    Revise
                  </Link>
                </div>
              ))
            )}
          </section>
        </>
      )}

      <section className="card stack">
        <h2 className="result-title">Delete my data</h2>
        <p className="material-snippet">
          Permanently removes every page, original file, note, chat, quiz, connection, and review
          in this workspace, including your profile, saved lesson and reading progress. Your sign-in stays active.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            className="clear-btn"
            onClick={() => setConfirmDelete(true)}
          >
            Delete my data
          </button>
        ) : (
          <div className="btn-row">
            <button
              type="button"
              className="danger-btn"
              onClick={handleDeleteAll}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Confirm delete all"}
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setConfirmDelete(false)}
              disabled={deleting}
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
