// Render brand/guidelines.html to a PDF and one PNG per page (brand/pages/).
// Usage: node brand/scripts/render-guidelines.mjs [--png]
import { chromium } from "playwright";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const url = "file://" + path.join(root, "guidelines.html");
const b = await chromium.launch();
rmSync(path.join(root, "pages"), { recursive: true, force: true });
mkdirSync(path.join(root, "pages"), { recursive: true });

// Motion frames of the animated logo, for the motion page.
const logo = readFileSync(path.join(root, "logo/sahab-logo-animated.svg"), "utf8");
const f = await b.newPage({ viewport: { width: 520, height: 200 }, deviceScaleFactor: 2 });
for (const [i, t] of [0.25, 0.8, 1.25, 1.55, 2.4].entries()) {
  await f.setContent(`<body style="margin:0;background:linear-gradient(125deg,#070B24,#1C2366 55%,#2F45C8)"><div style="padding:34px 36px">${logo.replace("<svg ", '<svg width="448" ')}</div></body>`);
  await f.waitForTimeout(50);
  await f.evaluate((ms) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; }), t * 1000);
  await f.screenshot({ path: path.join(root, "pages", `motion-${i + 1}.png`) });
}
await f.close();

const p = await b.newPage({ viewport: { width: 1334, height: 750 } });
await p.goto(url);
await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: path.join(root, "sahab-brand-guidelines.pdf"), width: "1334px", height: "750px", printBackground: true });
if (process.argv.includes("--png")) {
  const n = await p.locator("section.pg").count();
  for (let i = 0; i < n; i++) {
    await p.locator("section.pg").nth(i).screenshot({ path: path.join(root, "pages", `${String(i + 1).padStart(2, "0")}.png`) });
  }
}
await b.close();
