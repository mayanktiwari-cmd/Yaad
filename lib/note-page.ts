import { z } from "zod";
import type { NoteItem } from "./notes-db";

export const NOTE_PAGE_SIZE = 20;

export type NotePage = {
  notes: NoteItem[];
  nextCursor: string | null;
};

// Preserve PostgreSQL's microseconds. Restrict both fields before using them in filters.
export const noteCursor = z.string().max(80).transform((value) => value.split("|")).pipe(
  z.tuple([z.iso.datetime({ offset: true }), z.string().uuid()]),
);

export function notePage(rows: NoteItem[]): NotePage {
  const notes = rows.slice(0, NOTE_PAGE_SIZE);
  const last = notes.at(-1);
  const nextCursor = last && rows.length > NOTE_PAGE_SIZE ? `${last.updatedAt}|${last.id}` : null;
  return { notes, nextCursor };
}
