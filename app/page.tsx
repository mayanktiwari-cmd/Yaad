import { redirect } from "next/navigation";
import { Home } from "@/components/Home";
import "./home.css";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  if (typeof id === "string" && id) redirect("/read?id=" + encodeURIComponent(id));
  return <Home />;
}
