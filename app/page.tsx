import { SavedMaterialView } from "@/components/SavedMaterialView";
import { SourcePicker } from "@/components/SourcePicker";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;

  return (
    <section>
      <div className="page-narrow">
        <h1 className="page-title">Read</h1>
        <p className="tagline">
          Read a page or a paper, and actually remember it.
        </p>
      </div>
      {id ? (
        <SavedMaterialView id={id} />
      ) : (
        <div className="page-narrow">
          <SourcePicker />
        </div>
      )}
    </section>
  );
}
