// Render PWA PNG icons from the brand SVG symbol.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const jobs = [
  ["public/brand/sahab-symbol.svg", "public/icons/icon-192.png", 192],
  ["public/brand/sahab-symbol.svg", "public/icons/icon-512.png", 512],
  ["public/brand/sahab-symbol-maskable.svg", "public/icons/maskable-512.png", 512],
];
const b = await chromium.launch();
for (const [src, out, size] of jobs) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  const svg = readFileSync(src, "utf8");
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  await p.screenshot({ path: out, omitBackground: true });
  await p.close();
}
await b.close();
