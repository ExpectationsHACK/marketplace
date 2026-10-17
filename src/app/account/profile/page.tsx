import type { MeUser } from "@/lib/types";
import { api } from "@/lib/api/server";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  // Fresh, not the layout's session copy: the form edits exactly what's saved.
  return <ProfileForm me={await api<MeUser>("/me")} />;
}
