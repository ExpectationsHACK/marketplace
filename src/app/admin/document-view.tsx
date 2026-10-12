"use client";

import { useEffect, useState } from "react";
import { FileWarning } from "lucide-react";

/**
 * Shows a private verification file to a moderator. It's fetched through the
 * /api proxy (the session rides along) and displayed from a local blob URL:
 * the file's own response is sandboxed and never cached, so it can't be
 * framed or opened directly, and the copy here is dropped on unmount.
 */
export function DocumentView({ src, label }: { src: string; label: string }) {
  const [file, setFile] = useState<{ url: string; type: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url: string | null = null;
    const controller = new AbortController();
    fetch(src, { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        url = URL.createObjectURL(blob);
        setFile({ url, type: blob.type });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [src]);

  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-sm font-bold text-subdued">{label}</figcaption>
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-md bg-canvas">
        {failed ? (
          <span className="flex items-center gap-2 text-sm text-subdued">
            <FileWarning className="size-5" aria-hidden />
            Couldn&apos;t load this file
          </span>
        ) : !file ? (
          <span className="size-full animate-pulse bg-surface-hi" aria-label={`Loading ${label}`} />
        ) : file.type === "application/pdf" ? (
          <iframe src={file.url} title={label} className="size-full bg-white" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- a private blob, not an optimisable asset
          <img src={file.url} alt={label} className="size-full object-contain" />
        )}
      </div>
    </figure>
  );
}
