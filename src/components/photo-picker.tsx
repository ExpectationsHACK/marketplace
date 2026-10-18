"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ImagePlus, X } from "lucide-react";
import { uploadPhoto } from "@/lib/image";
import { goToSignIn, isUnauthorized } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { iconButtonStyles } from "@/components/ui/button";

/** The API takes up to 8 photos per listing or product. */
export const MAX_PHOTOS = 8;

/**
 * Up to MAX_PHOTOS photos, uploaded as they're picked (several at once is
 * fine). The first is the cover; "Move earlier" reorders, so any photo can
 * become the cover. `onBusyChange` lets the form hold its submit button
 * while uploads are still going.
 */
export function PhotoPicker({
  photos,
  onChange,
  onBusyChange,
  label = "Photos",
}: {
  photos: string[];
  onChange: (photos: string[]) => void;
  onBusyChange?: (busy: boolean) => void;
  label?: string;
}) {
  const inputId = useId();
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const room = MAX_PHOTOS - photos.length - uploading;
  // The list as it is now: someone may remove or reorder photos while others are still uploading.
  const latest = useRef(photos);
  useEffect(() => {
    latest.current = photos;
  }, [photos]);

  async function add(files: File[]) {
    const take = files.slice(0, Math.max(0, room));
    if (take.length === 0) return;
    setError(null);
    setUploading((n) => n + take.length);
    onBusyChange?.(true);
    let failed = 0;
    for (const file of take) {
      try {
        const path = await uploadPhoto(file);
        // Appended to the current list, so photos land in the order they were picked and edits made meanwhile stick.
        latest.current = [...latest.current, path];
        onChange(latest.current);
      } catch (err) {
        if (isUnauthorized(err)) return goToSignIn();
        failed++;
        setError(errorMessage(err, "We couldn't upload that photo. Try a JPG or PNG."));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    onBusyChange?.(false);
    if (files.length > take.length) setError(`Up to ${MAX_PHOTOS} photos. The first ${take.length - failed} were added.`);
  }

  function move(i: number) {
    const next = [...photos];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  }

  return (
    <div>
      <p className="mb-2 text-sm font-bold text-fg">
        {label} <span className="font-normal text-subdued">(optional, up to {MAX_PHOTOS})</span>
      </p>
      <ul className="grid grid-cols-3 gap-2 @md/main:grid-cols-4">
        {photos.map((src, i) => (
          <li key={src} className="relative aspect-square overflow-hidden rounded-md bg-tint">
            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo, served from /uploads */}
            <img src={src} alt={i === 0 ? "Cover photo" : `Photo ${i + 1}`} className="size-full object-cover" />
            {i === 0 && (
              <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-xs font-bold text-fg">Cover</span>
            )}
            <div className="absolute right-1 top-1 flex gap-1">
              {i > 0 && (
                <button
                  type="button"
                  onClick={() => move(i)}
                  aria-label={i === 1 ? `Make photo ${i + 1} the cover` : `Move photo ${i + 1} earlier`}
                  className={iconButtonStyles("sm", "bg-black/70 text-fg")}
                >
                  <ArrowLeft className="size-4" aria-hidden />
                </button>
              )}
              <button
                type="button"
                onClick={() => onChange(photos.filter((p) => p !== src))}
                aria-label={`Remove photo ${i + 1}`}
                className={iconButtonStyles("sm", "bg-black/70 text-fg")}
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          </li>
        ))}
        {Array.from({ length: uploading }, (_, i) => (
          <li key={`up-${i}`} className="flex aspect-square animate-pulse items-center justify-center rounded-md bg-tint text-sm text-subdued">
            Uploading…
          </li>
        ))}
        {room > 0 && (
          <li>
            <label
              htmlFor={inputId}
              className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-md px-2 text-center shadow-[inset_0_0_0_1px_var(--color-faint)] transition-shadow hover:shadow-[inset_0_0_0_1px_var(--color-fg)] has-[:focus-visible]:shadow-[inset_0_0_0_2px_var(--color-fg)]"
            >
              <ImagePlus className="size-6 text-subdued" aria-hidden />
              <span className="text-sm font-semibold">{photos.length === 0 ? "Add photos" : "Add more"}</span>
              <input
                id={inputId}
                type="file"
                accept="image/*"
                multiple
                // One batch at a time, so a second pick can't overwrite the first.
                disabled={uploading > 0}
                className="sr-only"
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = "";
                  void add(files);
                }}
              />
            </label>
          </li>
        )}
      </ul>
      <p className="mt-2 text-sm text-subdued" aria-live="polite">
        {photos.length === 0 ? "The first photo becomes the cover. Skip them and we generate one." : "The first photo is the cover."}
      </p>
      {error && <p className="mt-1 text-sm text-negative">{error}</p>}
    </div>
  );
}
