import { redirect } from "next/navigation";
import { SavedMaterialView } from "@/components/SavedMaterialView";
import { SourcePicker } from "@/components/SourcePicker";

const modes = {
  book: ["Book or PDF", "Open a file from your device or take a photo of a page.", "book"],
  research: ["Research paper or document", "Enter an arXiv paper ID, upload a PDF or scan a form.", "arxiv"],
} as const;

export default async function ReadPage({ searchParams }: {
  searchParams: Promise<{ id?: string; mode?: string }>;
}) {
  const { id, mode } = await searchParams;
  if (typeof id === "string" && id) return <SavedMaterialView key={id} id={id} />;
  if (mode === "pdf") redirect("/read?mode=book");
  const [title, hint, initial] = modes[mode === "research" ? "research" : "book"];
  return <section className="page-narrow">
    <SourcePicker initial={mode ? initial : "photo"} key={mode ?? "photo"} title={mode ? title : "Read"}
      hint={mode ? hint : "Take a photo, read a book or ask about a document."} />
  </section>;
}
