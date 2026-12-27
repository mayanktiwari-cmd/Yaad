import { WebLesson } from "@/components/WebLesson";
import { SpeechPlayer } from "@/components/SpeechPlayer";

export default function LearnPage() {
  return <section className="study-reader">
    <div>
      <h1 className="page-title">Learn anything</h1>
      <p>Ask a question in your language. Explore a short lesson and check the sources behind it.</p>
    </div>
    <SpeechPlayer><WebLesson /></SpeechPlayer>
  </section>;
}
