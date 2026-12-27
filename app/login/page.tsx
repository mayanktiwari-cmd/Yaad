import { Account } from "@/components/Account";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return <section className="page-narrow account stack">
    <h1 className="page-title">Your reading space</h1>
    <p>Sign in to keep your library, notes and revision together across devices.</p>
    <Account url={process.env.AMPLIFY_BACKEND_URL?.trim()} publishableKey={process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY?.trim()} />
  </section>;
}
