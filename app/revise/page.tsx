import { MemoryChallenge } from "@/components/MemoryChallenge";
import { SpeechPlayer } from "@/components/SpeechPlayer";
import { ReviseBoard } from "@/components/ReviseBoard";

export default function RevisePage() {
  return (
    <section className="page-narrow">
      <h1 className="page-title">Revise</h1>
      <p className="tagline">Due today, spaced intervals, and active recall.</p>
      <SpeechPlayer><MemoryChallenge><ReviseBoard /></MemoryChallenge></SpeechPlayer>
    </section>
  );
}
