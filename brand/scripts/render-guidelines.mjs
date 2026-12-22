// Render brand/guidelines.html to a PDF and one PNG per page (brand/pages/).
// Usage: node brand/scripts/render-guidelines.mjs [--png]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const url = "file://" + path.join(root, "guidelines.html");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1334, height: 750 } });
await p.goto(url);
await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: path.join(root, "sahab-brand-guidelines.pdf"), width: "1334px", height: "750px", printBackground: true });
if (process.argv.includes("--png")) {
  mkdirSync(path.join(root, "pages"), { recursive: true });
  const n = await p.locator("section.pg").count();
  for (let i = 0; i < n; i++) {
    await p.locator("section.pg").nth(i).screenshot({ path: path.join(root, "pages", `${String(i + 1).padStart(2, "0")}.png`) });
  }
}
await b.close();
