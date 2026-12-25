"use client";

import { useEffect, useState } from "react";
import type { ChatMessageItem } from "@/lib/chat-db";

interface NoteDraft {
  title: string;
  explanation: string;
  source_quote: string;
}

export function SideChat({
  materialId,
  selectedPassage,
  onPassageChange,
  onNoteSaved,
}: {
  materialId: string;
  selectedPassage: string;
  onPassageChange: (passage: string) => void;
  onNoteSaved: () => void;
}) {
  const [openMobile, setOpenMobile] = useState(false);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [stuckPrompt, setStuckPrompt] = useState(false);
  const [draft, setDraft] = useState<NoteDraft | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [noteStatus, setNoteStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/materials/${encodeURIComponent(materialId)}/chat`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          messages?: ChatMessageItem[];
          error?: string;
        };
        if (res.ok) setMessages(data.messages ?? []);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [materialId]);

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPassage.trim() || !question.trim()) return;
    setSending(true);
    setError(null);
    setNoteStatus(null);
    try {
      const res = await fetch(`/api/materials/${encodeURIComponent(materialId)}/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          passage: selectedPassage.trim(),
          question: question.trim(),
        }),
      });
      const data = (await res.json()) as {
        messages?: ChatMessageItem[];
        isStuck?: boolean;
        error?: string;
      };
      if (!res.ok || !data.messages) {
        throw new Error(data.error ?? "Could not answer doubt.");
      }
      setMessages((prev) => [...prev, ...data.messages!]);
      setQuestion("");
      if (data.isStuck) setStuckPrompt(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not answer doubt.");
    } finally {
      setSending(false);
    }
  }

  async function handleDraftNote() {
    setDraftBusy(true);
    setError(null);
    setNoteStatus(null);
    try {
      const res = await fetch(
        `/api/materials/${encodeURIComponent(materialId)}/note-draft`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ passage: selectedPassage.trim() }),
        },
      );
      const data = (await res.json()) as { draft?: NoteDraft; error?: string };
      if (!res.ok || !data.draft) {
        throw new Error(data.error ?? "Could not draft note.");
      }
      setDraft(data.draft);
      setStuckPrompt(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not draft note.");
    } finally {
      setDraftBusy(false);
    }
  }

  async function handleAcceptNote(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSavingNote(true);
    setError(null);
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          materialId,
          kind: "ai",
          title: draft.title.trim(),
          body: draft.explanation.trim(),
          sourceQuote: draft.source_quote.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not save AI note.");
      setDraft(null);
      setNoteStatus("Saved AI note and scheduled first review in 2 days.");
      onNoteSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save AI note.");
    } finally {
      setSavingNote(false);
    }
  }

  const panelBody = (
    <div className="stack">
      <div className="row-between">
        <h2 className="result-title">Side chat</h2>
        <button
          type="button"
          className="secondary-btn mobile-only"
          onClick={() => setOpenMobile(false)}
        >
          Close
        </button>
      </div>

      <div>
        <label className="field-label" htmlFor="passage-box">
          Selected passage (highlight text or tap any paragraph)
        </label>
        <textarea
          id="passage-box"
          className="text-input"
          rows={3}
          value={selectedPassage}
          onChange={(e) => onPassageChange(e.target.value)}
        />
      </div>

      {messages.length > 0 && (
        <div className="chat-log" aria-label="Chat history">
          {messages.map((m) => (
            <div key={m.id} className={m.role === "user" ? "chat-msg user" : "chat-msg"}>
              <p className="chat-role">{m.role === "user" ? "You" : "Yaad"}</p>
              <p className="chat-text">{m.content}</p>
              {m.citedSource && (
                <p className="hint" style={{ marginTop: "0.25rem" }}>
                  Earlier source: {m.citedSource}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <form className="stack" onSubmit={handleAsk}>
        <label className="field-label" htmlFor="doubt-input">
          Ask a doubt (English or Hindi)
        </label>
        <input
          id="doubt-input"
          className="text-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="What does this sentence mean?"
          disabled={sending}
        />
        <div className="btn-row">
          <button
            type="submit"
            className="action-btn"
            style={{ marginTop: 0 }}
            disabled={sending || !question.trim()}
          >
            {sending ? "Thinking..." : "Ask doubt"}
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={handleDraftNote}
            disabled={draftBusy || !selectedPassage.trim()}
          >
            {draftBusy ? "Drafting..." : "Still don't get it"}
          </button>
        </div>
      </form>

      {stuckPrompt && !draft && (
        <div className="subcard row-between">
          <span className="hint" style={{ marginTop: 0 }}>
            Still feels unclear? Turn this into a study note to revise later.
          </span>
          <button type="button" className="secondary-btn" onClick={handleDraftNote}>
            Draft AI note
          </button>
        </div>
      )}

      {draft && (
        <form className="subcard stack" onSubmit={handleAcceptNote}>
          <strong className="small-title">Draft AI note (edit or accept to save)</strong>
          <label className="field-label" htmlFor="draft-title">
            Idea
          </label>
          <input
            id="draft-title"
            className="text-input"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
          <label className="field-label" htmlFor="draft-body">
            Simple explanation
          </label>
          <textarea
            id="draft-body"
            className="text-input"
            rows={3}
            value={draft.explanation}
            onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
          />
          <label className="field-label" htmlFor="draft-quote">
            Source quote
          </label>
          <textarea
            id="draft-quote"
            className="text-input"
            rows={2}
            value={draft.source_quote}
            onChange={(e) => setDraft({ ...draft, source_quote: e.target.value })}
          />
          <div className="btn-row">
            <button type="submit" className="action-btn" style={{ marginTop: 0 }} disabled={savingNote}>
              {savingNote ? "Saving..." : "Accept & schedule (2 days)"}
            </button>
            <button type="button" className="secondary-btn" onClick={() => setDraft(null)}>
              Discard
            </button>
          </div>
        </form>
      )}

      {noteStatus && <p className="success">{noteStatus}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );

  return (
    <>
      <button
        type="button"
        className="sheet-fab mobile-only"
        onClick={() => setOpenMobile(true)}
      >
        Ask doubts / AI note
      </button>
      <aside
        className={openMobile ? "card side-chat open" : "card side-chat"}
        aria-label="Side chat"
      >
        {panelBody}
      </aside>
    </>
  );
}
