import { requireSession } from "@/lib/api/server";
import { SavedView } from "./saved-view";

export const metadata = { title: "Saved items" };

export default async function SavedPage() {
  await requireSession("/saved");
  return <SavedView />;
}
