import { SpeechPlayer } from "@/components/SpeechPlayer";
import { LibraryList } from "@/components/LibraryList";

export default function LibraryPage() {
  return (
    <section className="page-narrow">
      <h1 className="page-title">Library</h1>
      <p className="tagline">Find a passage or compare two or three readings.</p>
      <SpeechPlayer><LibraryList /></SpeechPlayer>
    </section>
  );
}
