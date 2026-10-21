// Draws the app icons from the logo mark (components/shell/logo.tsx) into
// public/icons: home-screen and install icons, a maskable one with a safe
// zone, the Apple touch icon, and the monochrome notification badge.
//   node scripts/make-icons.mjs
// Provenance: generated here from the vector mark; no external artwork.
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const ACCENT = "#1ed760"; // --color-accent
const FG = "#ffffff"; // --color-fg
const FRAME = "#000000"; // --color-frame

/** The mark in a 32-unit box, scaled into `size`, with `pad` units of margin on each side. */
function mark({ size, pad, background, ring = ACCENT, dot = FG }) {
  const box = 32 + pad * 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-pad} ${-pad} ${box} ${box}">
  ${background ? `<rect x="${-pad}" y="${-pad}" width="${box}" height="${box}" fill="${background}"/>` : ""}
  <circle cx="16" cy="16" r="11.5" fill="none" stroke="${ring}" stroke-width="5" stroke-linecap="round" stroke-dasharray="50 72.3" transform="rotate(10.5 16 16)"/>
  <circle cx="24.1" cy="7.9" r="3.1" fill="${dot}"/>
</svg>`);
}

await mkdir("public/icons", { recursive: true });
const out = (name, svg) => sharp(svg).png().toFile(`public/icons/${name}`);
await Promise.all([
  out("icon-192.png", mark({ size: 192, pad: 4, background: FRAME })),
  out("icon-512.png", mark({ size: 512, pad: 4, background: FRAME })),
  // Maskable: launchers crop to a circle or squircle, so the mark sits inside the central 80%.
  out("maskable-512.png", mark({ size: 512, pad: 12, background: FRAME })),
  out("apple-touch-icon.png", mark({ size: 180, pad: 6, background: FRAME })),
  // Android draws the badge as a white silhouette in the status bar: one color, transparent ground.
  out("badge-96.png", mark({ size: 96, pad: 2, ring: FG, dot: FG })),
]);
console.log("Wrote public/icons");
