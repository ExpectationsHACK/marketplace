import type { MeUser } from "@/lib/types";
import { api } from "@/lib/api/server";
import { ProfileForm } from "./profile-form";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("account.profile") };
}

export default async function ProfilePage() {
  // Fresh, not the layout's session copy: the form edits exactly what's saved.
  return <ProfileForm me={await api<MeUser>("/me")} />;
}
