import { ProfileView } from "@/components/ProfileView";
import { ProfileDetails } from "@/components/ProfileDetails";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function ProfilePage() {
  return <section className="page-narrow stack">
    <h1 className="page-title">Profile</h1>
    <ProfileDetails />
    <section className="card row-between">
      <div>
        <h2 className="result-title">Appearance</h2>
        <small>Choose a theme for this device</small>
      </div>
      <ThemeToggle />
    </section>
    <ProfileView />
  </section>;
}
