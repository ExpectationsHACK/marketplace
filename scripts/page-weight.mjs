// Measures server render time and shipped JavaScript for key pages of a running
// production build:   npx next start -p 3100   then   node scripts/page-weight.mjs [base]
import { gzipSync } from "node:zlib";

const BASE = process.argv[2] ?? "http://localhost:3100";
const PAGES = ["/", "/search?q=iphone", "/listings/FOR_SALE", "/listing/l1", "/s/kwame-sneaks", "/product/p7", "/profile/u4", "/signin"];
const chunkCache = new Map();

async function chunkBytes(src) {
  if (!chunkCache.has(src)) {
    const buf = Buffer.from(await (await fetch(new URL(src, BASE))).arrayBuffer());
    chunkCache.set(src, { raw: buf.length, gz: gzipSync(buf).length });
  }
  return chunkCache.get(src);
}

for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).status < 500) break; } catch {} await new Promise((r) => setTimeout(r, 1000)); }
for (const page of PAGES) {
  await fetch(BASE + page); // warm
  const times = [];
  let html = "";
  for (let i = 0; i < 5; i++) {
    const t = performance.now();
    html = await (await fetch(BASE + page)).text();
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  const scripts = [...new Set([...html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)].map((m) => m[1]))];
  let raw = 0, gz = 0;
  for (const s of scripts) { const b = await chunkBytes(s); raw += b.raw; gz += b.gz; }
  console.log(`${times[2].toFixed(0).padStart(5)}ms  html ${(gzipSync(html).length / 1024).toFixed(1).padStart(5)}KB gz  js ${(raw / 1024).toFixed(0).padStart(4)}KB (${(gz / 1024).toFixed(0)}KB gz, ${scripts.length} files)  ${page}`);
}
