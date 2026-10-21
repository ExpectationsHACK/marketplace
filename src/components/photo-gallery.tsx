"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";
import { useLowData } from "@/lib/low-data";
import { thumbOf } from "@/lib/photos";

/** A row of a listing's photos; each opens the viewer. */
export function PhotoStrip({ images, title, onOpen }: { images: string[]; title: string; onOpen: (index: number) => void }) {
  return (
    <section aria-labelledby="photos-heading" className="mb-10">
      <h2 id="photos-heading" className="text-2xl font-bold tracking-[-0.02em]">
        Photos <span className="tabular text-base font-normal text-subdued">{images.length}</span>
      </h2>
      <ul className="mt-3 flex snap-x gap-2 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {images.map((src, i) => (
          <li key={src} className="shrink-0 snap-start">
            <button
              type="button"
              onClick={() => onOpen(i)}
              aria-label={`View photo ${i + 1} of ${images.length}`}
              className="block overflow-hidden rounded-md bg-tint transition-opacity hover:opacity-90"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo, served from /uploads */}
              <img src={thumbOf(src)} alt={`${title}, photo ${i + 1}`} loading="lazy" className="aspect-[4/3] w-48 object-cover @3xl/main:w-60" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Full-screen photo viewer: arrows (and the arrow keys) step through,
 * Escape or the close button leaves. Controlled: `index` null means closed.
 */
export function PhotoViewer({
  images,
  title,
  index,
  onIndex,
}: {
  images: string[];
  title: string;
  index: number | null;
  onIndex: (index: number | null) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = index !== null;
  const lowData = useLowData().active;
  // Low-data mode: thumbnails until asked, per photo.
  const [full, setFull] = useState<Set<string>>(new Set());

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const count = images.length;
  const step = (by: number) => index !== null && onIndex((index + by + count) % count);

  return (
    <dialog
      ref={ref}
      aria-label={`${title}: photos`}
      onClose={() => onIndex(null)}
      onKeyDown={(e) => {
        if (count < 2) return;
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/95 p-0 text-fg backdrop:bg-black/70"
    >
      {open && (
        <div className="relative flex h-full flex-col">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <p className="tabular text-sm text-subdued" aria-live="polite">
              {index + 1} / {count}
            </p>
            <button type="button" onClick={() => onIndex(null)} aria-label="Close photos" className={iconButtonStyles("md")}>
              <X className="size-6" aria-hidden />
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6">
            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo, served from /uploads */}
            <img
              src={lowData && !full.has(images[index]) ? thumbOf(images[index]) : images[index]}
              alt={`${title}, photo ${index + 1} of ${count}`}
              className="max-h-full max-w-full rounded-md object-contain"
            />
            {lowData && !full.has(images[index]) && thumbOf(images[index]) !== images[index] && (
              <button
                type="button"
                onClick={() => setFull((s) => new Set(s).add(images[index]))}
                className={buttonStyles("outline", "sm", "absolute bottom-8 left-1/2 -translate-x-1/2 bg-black/70")}
              >
                Load full photo
              </button>
            )}
            {count > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Previous photo"
                  className={iconButtonStyles("md", "absolute left-2 top-1/2 -translate-y-1/2 bg-black/60 text-fg")}
                >
                  <ChevronLeft className="size-6" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Next photo"
                  className={iconButtonStyles("md", "absolute right-2 top-1/2 -translate-y-1/2 bg-black/60 text-fg")}
                >
                  <ChevronRight className="size-6" aria-hidden />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
