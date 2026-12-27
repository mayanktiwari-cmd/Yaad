import type { NoteKind } from "@/lib/notes-db";
import { SpeechPlayer } from "@/components/SpeechPlayer";
import { NotesManager } from "@/components/NotesManager";

export default async function NotesPage({ searchParams }: { searchParams: Promise<{ kind?: string; id?: string }> }) {
  const { kind, id } = await searchParams;
  const tab: NoteKind = kind === "sticky" || kind === "notebook" ? kind : "ai";
  return (
    <section className="page-narrow">
      <h1 className="page-title">Notes</h1>
      <p className="tagline">AI notes, sticky notes, and your study notebook.</p>
      <SpeechPlayer><NotesManager key={id} initialTab={tab} initialId={id} /></SpeechPlayer>
    </section>
  );
}
