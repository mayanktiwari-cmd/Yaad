import { LearnAnything } from "@/components/WebLesson";
import { SpeechPlayer } from "@/components/SpeechPlayer";
import Link from "next/link";

export default function LearnPage() {
  return <section className="study-reader">
    <div>
      <h1 className="page-title">Learn anything</h1>
      <p>Type or speak a question, or <Link className="inline-link" href="/read">ask about a photo</Link>.</p>
    </div>
    <SpeechPlayer><LearnAnything /></SpeechPlayer>
  </section>;
}
