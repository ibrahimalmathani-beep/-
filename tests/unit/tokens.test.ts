import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { contrastRatio } from "@/lib/brand/contrast";
import { renderTokensCss } from "../../scripts/build-tokens.mjs";

const tokens = JSON.parse(readFileSync("brand/tokens.json", "utf8"));

test("contrastRatio matches WCAG reference values", () => {
  expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
  expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
  expect(contrastRatio("#767676", "#FFFFFF")).toBeCloseTo(4.54, 1);
});

test("every declared text pair meets WCAG AA (4.5:1)", () => {
  const c = tokens.color;
  const resolve = (ref: string) => ref.split(".").reduce((o: Record<string, unknown>, k) => o[k] as Record<string, unknown>, c) as unknown as string;
  for (const [fg, bg] of tokens.textPairs as [string, string][]) {
    expect(contrastRatio(resolve(fg), resolve(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  }
});

test("src/app/tokens.css is generated from brand/tokens.json (run npm run tokens)", () => {
  expect(readFileSync("src/app/tokens.css", "utf8")).toBe(renderTokensCss(tokens));
});
