// Generate src/app/tokens.css (Tailwind 4 @theme) from brand/tokens.json.
// Usage: node scripts/build-tokens.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** @param {Record<string, any>} t */
export function renderTokensCss(t) {
  const lines = [];
  const color = (name, v) => lines.push(`  --color-${name}: ${v};`);
  for (const [k, v] of Object.entries(t.color)) {
    if (typeof v === "string") color(k, v);
    else for (const [step, hex] of Object.entries(v)) color(`${k}-${step}`, hex);
  }
  const resolve = (ref) => ref.split(".").reduce((o, k) => o[k], t.color);
  for (const [k, ref] of Object.entries(t.alias)) color(k, resolve(ref));
  for (const [k, v] of Object.entries(t.font)) lines.push(`  --font-${k}: ${v};`);
  for (const [k, v] of Object.entries(t.radius)) lines.push(`  --radius-${k}: ${v};`);
  for (const [k, v] of Object.entries(t.motion)) lines.push(`  --${k}: ${v};`);
  const extra = Object.entries(t.gradient).map(([k, v]) => `.bg-${k} {\n  background: ${v};\n}`);
  return `/* Generated from brand/tokens.json by scripts/build-tokens.mjs. Do not edit by hand. */\n@theme {\n${lines.join("\n")}\n}\n\n${extra.join("\n")}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t = JSON.parse(readFileSync("brand/tokens.json", "utf8"));
  writeFileSync("src/app/tokens.css", renderTokensCss(t));
  console.log("wrote src/app/tokens.css");
}
