import { readFileSync } from "node:fs";
import path from "node:path";
import { formatSar } from "@/lib/money";

const root = process.cwd();
const font = (w: string) => readFileSync(path.join(root, "assets/fonts", `GamilaArabic-${w}.ttf`)).toString("base64");
let cache: { css: string; logo: string } | null = null;

function assets() {
  cache ??= {
    css: [["Regular", 400], ["Medium", 500], ["Bold", 700]]
      .map(([w, n]) => `@font-face{font-family:Gamila;font-weight:${n};src:url(data:font/ttf;base64,${font(String(w))}) format("truetype")}`)
      .join(""),
    logo: readFileSync(path.join(root, "brand/logo/sahab-logo-tagline.svg"), "utf8"),
  };
  return cache;
}

export function escapeHtml(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Amount for HTML: digits isolated LTR, currency after (reads naturally in RTL). */
export function sarHtml(halalas: number): string {
  const t = formatSar(halalas).replace(" ر.س", "");
  return `<bdi dir="ltr">${t}</bdi> ر.س`;
}

export function pageShell(title: string, body: string): string {
  const a = assets();
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>${a.css}
*{box-sizing:border-box}body{font-family:Gamila,sans-serif;color:#1b1f2e;margin:0;font-size:13px;line-height:1.7}
.head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1C2366;padding-bottom:10px;margin-bottom:14px}
.logo svg{height:64px;width:auto}.doc{text-align:left}.doc h1{margin:0;color:#1C2366;font-size:20px}.muted{color:#6b7280}
table{width:100%;border-collapse:collapse}td,th{padding:7px 8px;border-bottom:1px solid #e5e1d8;text-align:right;vertical-align:top}
th{background:#F2F4FA;color:#1C2366;font-weight:500;width:34%}.num{direction:ltr;unicode-bidi:embed;white-space:nowrap}
.amount{font-size:18px;font-weight:700;color:#1C2366}.neg{color:#b42318}
.stamp{position:fixed;top:22%;left:8%;transform:rotate(-18deg);border:5px solid #b42318;color:#b42318;font-size:64px;font-weight:700;padding:4px 36px;border-radius:12px;opacity:.75}
.print{position:relative;height:120px;margin:0 0 16px;background:#F2F4FA;border-radius:10px;overflow:hidden}.print svg{position:absolute;inset:0;width:100%;height:100%}
.print-cap{position:absolute;top:10px;left:14px;display:flex;flex-direction:column;color:#1C2366}.print-cap span{font-size:11px;color:#525A7F}
.sign{display:flex;justify-content:space-between;margin-top:70px}.sign div{width:45%;border-top:1px solid #1C2366;padding-top:6px;text-align:center}
</style></head><body><div class="head"><div class="logo">${a.logo}</div><div class="doc">${body.split("<!--doc-->")[0]}</div></div>${body.split("<!--doc-->")[1] ?? ""}</body></html>`;
}
