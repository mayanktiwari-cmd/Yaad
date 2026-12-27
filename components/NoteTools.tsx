import { useState } from "react";
import type { NoteItem } from "@/lib/notes-db";
import { noteRequest } from "@/lib/note-request";

export function NoteTools({ note, onMove }: { note: NoteItem; onMove: () => void }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  function print() {
    const page = window.open("", "_blank");
    if (!page) return setStatus("Allow pop-ups to print this note.");
    page.opener = null;
    const doc = page.document;
    doc.title = note.title;
    const title = doc.createElement("h1");
    title.textContent = note.title;
    const body = doc.createElement("div");
    body.textContent = [note.header, note.body, note.footer].filter(Boolean).join("\n\n");
    body.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;font:12pt/1.6 system-ui;";
    doc.body.append(title, body);
    page.onafterprint = () => page.close();
    page.print();
  }

  return <details className="note-tools">
    <summary>{note.folder || "Subject folder"} · Print / Save PDF</summary>
    <form className="row-between" onSubmit={async event => {
      event.preventDefault();
      const folder = new FormData(event.currentTarget).get("folder");
      setBusy(true);
      try {
        const saved = await noteRequest<{ folder: string }>("/api/workspace", "Couldn’t move note.", {
          method: "PATCH", headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: note.id, folder }),
        });
        setStatus(saved.folder ? "Filed in " + saved.folder : "Folder removed");
        onMove();
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Couldn’t move note.");
      } finally {
        setBusy(false);
      }
    }}>
      <input className="text-input" name="folder" list="subjects" aria-label="Subject" maxLength={60}
        placeholder="Subject folder" defaultValue={note.folder} disabled={busy} />
      <button className="secondary-btn" disabled={busy}>Save folder</button>
      <button className="secondary-btn" type="button" onClick={print}>Print / Save PDF</button>
    </form>
    {status && <span role="status">{status}</span>}
  </details>;
}
