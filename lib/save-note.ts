import type { NoteItem, NoteKind } from "./notes-db";
import { noteRequest } from "./note-request";

type Submission = {
  kind: NoteKind;
  materialId: string | null;
  title: string;
  body: string;
  header?: string;
  footer?: string;
  sourceQuote?: string;
};

// One instance per editor. A lost response leaves the ID available for retry.
// A deliberate second save after success gets a fresh ID, even for identical text.
export function createNoteSaver() {
  let pending: { id: string; payload: string } | undefined;
  return async (input: Submission): Promise<NoteItem> => {
    const payload = JSON.stringify(input);
    if (pending?.payload !== payload) pending = { id: crypto.randomUUID(), payload };
    const current = pending;
    const fallback = "Couldn’t confirm the save. Retry without changing your note.";
    const { note } = await noteRequest<{ note: NoteItem }>("/api/notes", fallback, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...input, requestId: current.id }),
    });
    if (!note?.id) throw new Error(fallback);
    if (pending === current) pending = undefined;
    return note;
  };
}
