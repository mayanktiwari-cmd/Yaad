import { ProfileDetails } from "@/components/ProfileDetails";

export default function WelcomePage() {
  return <section className="page-narrow account stack">
    <h1 className="page-title">Welcome to Yaad</h1>
    <p>You can change these details anytime in Profile.</p>
    <ProfileDetails welcome />
  </section>;
}
