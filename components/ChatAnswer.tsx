import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function ChatAnswer({ text }: { text: string }) {
  return (
    <div className="answer-prose" data-selectable="answer">
      <Markdown skipHtml remarkPlugins={[remarkGfm]} components={{
        h1: ({ children }) => <h3>{children}</h3>,
        h2: ({ children }) => <h3>{children}</h3>,
        h3: ({ children }) => <h4>{children}</h4>,
        table: ({ children }) => <div className="table-scroll"><table>{children}</table></div>,
        // Never initiate network requests from generated Markdown.
        img: ({ alt }) => <span>{alt}</span>,
        a: ({ children }) => <span>{children}</span>,
      }}>{text}</Markdown>
    </div>
  );
}
