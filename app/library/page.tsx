import { LibraryList } from "@/components/LibraryList";

export default function LibraryPage() {
  return (
    <section className="page-narrow">
      <h1 className="page-title">Library</h1>
      <p className="tagline">All pages and papers saved on this browser.</p>
      <LibraryList />
    </section>
  );
}
