"use client";

import { useLowData } from "@/lib/low-data";
import { thumbOf } from "@/lib/photos";

/**
 * An uploaded photo (from /uploads). Normally the browser picks the 480px
 * thumbnail or the full 1600px photo from srcSet; in low-data mode it always
 * gets the thumbnail.
 */
export function Photo({ src, srcSet, sizes, alt = "", className, loading = "lazy" }: { src: string; srcSet?: string; sizes?: string; alt?: string; className?: string; loading?: "lazy" | "eager" }) {
  const { active } = useLowData();
  return (
    // eslint-disable-next-line @next/next/no-img-element -- uploaded photos are already sized by the API; next/image would add nothing
    <img src={active ? thumbOf(src) : src} srcSet={active ? undefined : srcSet} sizes={active ? undefined : sizes} alt={alt} loading={loading} className={className} />
  );
}
