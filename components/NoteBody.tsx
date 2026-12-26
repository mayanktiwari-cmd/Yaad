import { parseSafeMarkdown } from "@/lib/markdown-safe";

export function NoteBody({ text }: { text: string }) {
  const blocks = parseSafeMarkdown(text);
  return (
    <div className="stack" style={{ gap: "0.45rem" }}>
      {blocks.map((block, idx) => {
        if (block.kind === "h1") return <h3 key={idx} className="md-h1">{block.text}</h3>;
        if (block.kind === "h2") return <h4 key={idx} className="md-h2">{block.text}</h4>;
        if (block.kind === "h3") return <h5 key={idx} className="md-h3">{block.text}</h5>;
        if (block.kind === "ul") {
          return (
            <ul key={idx} className="md-list">
              {block.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          );
        }
        return <p key={idx} className="md-p">{block.text}</p>;
      })}
    </div>
  );
}
