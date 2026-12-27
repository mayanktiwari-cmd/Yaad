import { redirect } from "next/navigation";
import { AccountScreen } from "@/components/AccountScreen";
import { Home } from "@/components/Home";
import { isAuthLanding } from "@/lib/auth-redirect";
import "./home.css";

export default async function HomePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (isAuthLanding(params)) return <AccountScreen />;
  const { id } = params;
  if (typeof id === "string" && id) redirect("/read?id=" + encodeURIComponent(id));
  return <Home />;
}
