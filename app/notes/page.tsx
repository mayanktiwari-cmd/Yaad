import { SpeechPlayer } from "@/components/SpeechPlayer";
import { NotesManager } from "@/components/NotesManager";

export default function NotesPage() {
  return (
    <section className="page-narrow">
      <h1 className="page-title">Notes</h1>
      <p className="tagline">AI notes, sticky notes, and your study notebook.</p>
      <SpeechPlayer><NotesManager /></SpeechPlayer>
    </section>
  );
}
