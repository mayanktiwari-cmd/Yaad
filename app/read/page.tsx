import { SavedMaterialView } from "@/components/SavedMaterialView";
import { SourcePicker } from "@/components/SourcePicker";

const modes = {
  book: ["Book", "Photograph a page or choose a scan to begin.", "photo"],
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
    <h1 className="page-title">{mode ? title : "Read"}</h1>
    <p className="tagline">{mode ? hint : "Take a photo or open a document, then ask Yaad about it."}</p>
    <SourcePicker initial={initial} key={initial} />
  </section>;
}
