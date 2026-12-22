// Export the parts of the visual system that live in app code, for the brand book and designers:
// brand/icons/*.svg and brand/system.json (fingerprint examples, contrast checks).
// Usage: npx tsx brand/scripts/export-system.tsx
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { Icon, ICON_NAMES } from "../../src/components/Icon";
import { threadPrint } from "../../src/lib/brand/thread-print";
import { contrastRatio } from "../../src/lib/brand/contrast";

mkdirSync("brand/icons", { recursive: true });
for (const name of ICON_NAMES) {
  const svg = renderToStaticMarkup(<Icon name={name} size={24} />).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ class="[^"]*"/, "").replace(/ aria-hidden="true"/, "");
  writeFileSync(`brand/icons/${name}.svg`, svg + "\n");
}

// Three made-up months: steady, rising, and a month with a week off.
const rnd = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const r1 = rnd(7), r2 = rnd(42), r3 = rnd(99);
const examples = [
  { label: "منتظم", days: Array.from({ length: 30 }, (_, i) => (i % 7 === 5 ? 0 : 18 + Math.round(r1() * 6))) },
  { label: "متصاعد", days: Array.from({ length: 30 }, (_, i) => (i % 7 === 5 ? 0 : 4 + i + Math.round(r2() * 5))) },
  { label: "بإجازة أسبوع", days: Array.from({ length: 30 }, (_, i) => (i >= 10 && i < 17) || i % 7 === 5 ? 0 : 10 + Math.round(r3() * 22)) },
];
const fingerprints = examples.map((e) => ({ ...e, dark: threadPrint(e.days, { width: 600, height: 260 }), light: threadPrint(e.days, { width: 600, height: 260, tone: "light" }) }));

const tokens = JSON.parse(readFileSync("brand/tokens.json", "utf8"));
const resolve = (ref: string): string => ref.split(".").reduce((o: any, k) => o[k], tokens.color);
const contrast = (tokens.textPairs as [string, string][]).map(([fg, bg]) => ({ fg, bg, fgHex: resolve(fg), bgHex: resolve(bg), ratio: Math.round(contrastRatio(resolve(fg), resolve(bg)) * 10) / 10 }));

writeFileSync("brand/system.json", JSON.stringify({ icons: ICON_NAMES, fingerprints, contrast }, null, 1));
console.log(`exported ${ICON_NAMES.length} icons, ${fingerprints.length} fingerprints, ${contrast.length} contrast pairs`);
