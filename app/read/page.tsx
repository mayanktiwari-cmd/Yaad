import { SavedMaterialView } from "@/components/SavedMaterialView";
import { SourcePicker } from "@/components/SourcePicker";

const modes = {
  book: ["Book", "Open a book from your device or photograph a page.", "book"],
  research: ["Research paper or document", "Enter an arXiv paper ID, upload a PDF or scan a form.", "arxiv"],
  pdf: ["PDF summariser and learner", "Open a PDF, then choose Summarise or Teach it back.", "pdf"],
} as const;

export default async function ReadPage({ searchParams }: {
  searchParams: Promise<{ id?: string; mode?: string }>;
}) {
  const { id, mode } = await searchParams;
  if (typeof id === "string" && id) return <SavedMaterialView key={id} id={id} />;
  const [title, hint, initial] = modes[mode === "research" || mode === "pdf" ? mode : "book"];
  return <section className="page-narrow">
    <SourcePicker initial={mode ? initial : "photo"} key={mode ?? "photo"} title={mode ? title : "Read"}
      hint={mode ? hint : "Take a photo, read a book or ask about a document."} />
  </section>;
}
