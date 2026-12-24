import { PhotoPicker } from "@/components/PhotoPicker";

export default function HomePage() {
  return (
    <main className="page">
      <header className="header">
        <h1>Yaad</h1>
        <p className="tagline">
          Photograph a book page today, still remember it next month.
        </p>
      </header>
      <PhotoPicker />
    </main>
  );
}
