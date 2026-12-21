import { chromium, type Browser } from "playwright";
import { existsSync } from "node:fs";

let browserPromise: Promise<Browser> | null = null;

function launch(): Promise<Browser> {
  const exe = process.env.CHROMIUM_PATH;
  return chromium.launch({
    executablePath: exe && existsSync(exe) ? exe : undefined,
    args: ["--no-sandbox"],
  });
}

/** Render a full HTML document to PDF (A5 portrait by default). */
export async function renderPdf(html: string, opts: { format?: "A4" | "A5" } = {}): Promise<Buffer> {
  browserPromise ??= launch();
  let browser = await browserPromise;
  if (!browser.isConnected()) {
    browserPromise = launch();
    browser = await browserPromise;
  }
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    return await page.pdf({ format: opts.format ?? "A5", printBackground: true, margin: { top: "12mm", bottom: "12mm", left: "10mm", right: "10mm" } });
  } finally {
    await page.close();
  }
}
