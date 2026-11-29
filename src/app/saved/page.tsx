import { requireSession } from "@/lib/api/server";
import { SavedView } from "./saved-view";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("saved.title") };
}

export default async function SavedPage() {
  await requireSession("/saved");
  return <SavedView />;
}
