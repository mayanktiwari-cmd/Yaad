import { WebLesson } from "@/components/WebLesson";
import { SpeechPlayer } from "@/components/SpeechPlayer";

export default function LearnPage() {
  return <section className="study-reader">
    <div>
      <h1 className="page-title">Learn anything</h1>
      <p>Ask in your language. Get a direct answer and explore related facts from the web.</p>
    </div>
    <SpeechPlayer><WebLesson /></SpeechPlayer>
  </section>;
}
