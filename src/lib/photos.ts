// Uploaded photo URLs. The API stores each photo as /uploads/<uuid>.webp (up to
// 1600px) with a 480px thumbnail beside it, /uploads/<uuid>-480.webp. Older
// uploads (jpg/png) have no thumbnail and are used as they are.

const RESIZED = /^(\/uploads\/[0-9a-f-]{36})\.webp$/;

/** The 480px thumbnail, or the photo itself when it has none. */
export function thumbOf(image: string): string {
  const m = RESIZED.exec(image);
  return m ? `${m[1]}-480.webp` : image;
}

/** Both sizes, for the browser to choose from with `sizes`. */
export function photoSrcSet(image: string): string | undefined {
  const m = RESIZED.exec(image);
  return m ? `${m[1]}-480.webp 480w, ${image} 1600w` : undefined;
}
