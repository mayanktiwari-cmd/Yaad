import Link from "next/link";
import { ProfileView } from "@/components/ProfileView";

export default function ProfilePage() {
  return (
    <section className="page-narrow">
      <h1 className="page-title">Profile</h1>
      <p className="tagline">Activity, learning health, and data controls.</p>
      <Link className="study-btn" href="/login">Account and sign-in</Link>
      <ProfileView />
    </section>
  );
}
