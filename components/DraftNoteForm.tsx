"use client";

import { useState } from "react";
import { createNoteSaver } from "@/lib/save-note";
import { noteRequest } from "@/lib/note-request";

interface NoteDraft {
  title: string;
  explanation: string;
  source_quote: string;
}

export function DraftNoteForm({ materialId, passage: selectedPassage, stuck }: {
  materialId: string; passage: string; stuck: boolean;
}) {
  const [draft, setDraft] = useState<NoteDraft | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [noteStatus, setNoteStatus] = useState<string | null>(null);
  const [saveNote] = useState(createNoteSaver);
  const [error, setError] = useState<string | null>(null);

  async function handleDraftNote() {
    setDraftBusy(true);
    setError(null);
    setNoteStatus(null);
    try {
      const { draft } = await noteRequest<{ draft: NoteDraft }>(
        `/api/materials/${encodeURIComponent(materialId)}/note-draft`,
        "Could not draft your note. Try again or save a sticky note.",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ passage: selectedPassage.trim() }),
        },
      );
      if (!draft?.source_quote) throw new Error("Could not draft a note. Please try again.");
      setDraft(draft);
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
      await saveNote({
        materialId,
        kind: "ai",
        title: draft.title.trim(),
        body: draft.explanation.trim(),
        sourceQuote: draft.source_quote.trim(),
      });
      setDraft(null);
      setNoteStatus("Saved AI note and scheduled first review in 2 days.");
      window.dispatchEvent(new Event("yaad-reviews-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save AI note.");
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div className="stack">
      {!draft && <div className="row-between">
        {stuck && <span>Need another explanation? Save a study note for revision.</span>}
        <button type="button" className="study-btn" onClick={handleDraftNote}
          disabled={draftBusy || !selectedPassage.trim()}>
          {draftBusy ? "Drafting…" : "Still don't get it"}
        </button>
      </div>}
      {draft && (
        <form className="subcard stack" onSubmit={handleAcceptNote}>
          <strong className="small-title">Draft AI note (edit or accept to save)</strong>
          <label className="field-label" htmlFor="draft-title">
            Idea
          </label>
          <input
            disabled={savingNote}
            id="draft-title"
            maxLength={160}
            className="text-input"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
          <label className="field-label" htmlFor="draft-body">
            Simple explanation
          </label>
          <textarea
            disabled={savingNote}
            id="draft-body"
            maxLength={20000}
            className="text-input"
            rows={3}
            value={draft.explanation}
            onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
          />
          <label className="field-label" htmlFor="draft-quote">
            Source quote
          </label>
          <textarea
            disabled={savingNote}
            id="draft-quote"
            maxLength={1500}
            className="text-input"
            rows={2}
            value={draft.source_quote}
            onChange={(e) => setDraft({ ...draft, source_quote: e.target.value })}
          />
          <div className="btn-row">
            <button type="submit" className="action-btn" style={{ marginTop: 0 }} disabled={savingNote}>
              {savingNote ? "Saving..." : "Accept & schedule (2 days)"}
            </button>
            <button type="button" className="secondary-btn" disabled={savingNote} onClick={() => setDraft(null)}>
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
}
