import { PhotoPicker } from "@/components/PhotoPicker";
import { SavedMaterialView } from "@/components/SavedMaterialView";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;

  return (
    <section className="page-narrow">
      <h1 className="page-title">Read</h1>
      <p className="tagline">
        Read a page or a paper, and actually remember it.
      </p>
      {id ? <SavedMaterialView id={id} /> : <PhotoPicker />}
    </section>
  );
}
