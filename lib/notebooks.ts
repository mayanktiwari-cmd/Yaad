import type { NoteItem } from "./notes-db";
import { noteRequest } from "./note-request";

export type NotebookTarget = Pick<NoteItem, "id" | "title" | "updatedAt">;
export type Section = Pick<NoteItem, "title" | "body"> & Partial<Pick<NoteItem, "header" | "footer">>;

export function appendSection(previous: string, section: Section) {
  const heading = "## " + section.title.trim().replace(/[\r\n]+/g, " ");
  const result = [previous, heading, section.header, section.body, section.footer].filter(Boolean).join("\n\n");
  return result.length <= 20_000 ? result : null;
}

export async function addToNotebook(target: NotebookTarget, section: Section) {
  const { note } = await noteRequest<{ note: NoteItem }>(
    `/api/notes/${target.id}`, "Couldn’t confirm the addition. Check your notebook before retrying.", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ append: section, updatedAt: target.updatedAt }),
    },
  );
  if (note?.id !== target.id) throw new Error("Couldn’t confirm your update.");
  return note;
}
