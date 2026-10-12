import { requireSession } from "@/lib/api/server";
import { LibraryView } from "./library-view";

export const metadata = { title: "Saved & following" };

export default async function LibraryPage() {
  await requireSession("/library");
  return <LibraryView />;
}
