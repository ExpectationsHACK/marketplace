import { requireSession } from "@/lib/api/server";
import { LibraryView } from "./library-view";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("library.title") };
}

export default async function LibraryPage() {
  await requireSession("/library");
  return <LibraryView />;
}
