import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { WebContext } from "@/lib/search";
import { answerText } from "@/lib/speech";
import { Listen } from "./SpeechPlayer";
import { Translate } from "./Translate";

const webNotice = {
  unavailable: "Web facts are unavailable. This answer has no web sources.",
  limit: "The monthly search limit has been reached. This answer has no web sources.",
  no_match: "No matching web evidence found. This answer is from the model.",
  length: "Web search is available for questions between 3 and 300 characters.",
};

export function ChatAnswer({ text, web, lesson }: { text: string; web?: WebContext; lesson?: boolean }) {
  const plain = answerText(text);
  return <>
    <FormattedAnswer text={text} />
    {web && ("facts" in web ? <section className="web-facts">
      <h3>From the web</h3>
      <small>These are related quotes. Check the source for context.</small>
      {web.facts.map(({ text: quote, url }) => <div key={quote}>
        <p data-selectable="web"><q>{quote}</q></p>
        <a className="inline-link" href={url} target="_blank" rel="noopener noreferrer">
          {new URL(url).hostname.replace(/^www\./, "")} ↗
        </a>
      </div>)}
    </section> : <p className="hint">{webNotice[web.reason]}</p>)}
    <Listen label={lesson ? "Listen to lesson" : "Listen to answer"} text={plain} />
    <Translate text={plain} />
  </>;
}

function FormattedAnswer({ text }: { text: string }) {
  return (
    <div className="answer-prose" data-selectable="answer">
      <Markdown skipHtml remarkPlugins={[remarkGfm]} components={{
        h1: ({ children }) => <h3>{children}</h3>,
        h2: ({ children }) => <h3>{children}</h3>,
        h3: ({ children }) => <h4>{children}</h4>,
        table: ({ children }) => <div className="table-scroll" tabIndex={0} role="region" aria-label="Answer table">
          <table>{children}</table>
        </div>,
        // Never initiate network requests from generated Markdown.
        img: ({ alt }) => <span>{alt}</span>,
        a: ({ children }) => <span>{children}</span>,
      }}>{text}</Markdown>
    </div>
  );
}
