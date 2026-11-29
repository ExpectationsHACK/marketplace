import { getT } from "@/lib/i18n/server";
import { pathWithQuery, requireSession } from "@/lib/api/server";
import { PostWizard, type Mode } from "./post-wizard";

export async function generateMetadata() {
  return { title: (await getT())("top.post") };
}

export default async function PostPage({ searchParams }: PageProps<"/post">) {
  const params = await searchParams;
  await requireSession(pathWithQuery("/post", params));
  const { mode } = params;
  const initial: Mode = mode === "classified" || mode === "product" ? mode : "choose";
  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-6 sm:px-6 lg:pt-12">
      <PostWizard key={initial} initialMode={initial} />
    </div>
  );
}
