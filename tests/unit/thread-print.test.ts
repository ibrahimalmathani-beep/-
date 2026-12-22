import { expect, test } from "vitest";
import { threadPrint } from "@/lib/brand/thread-print";

const paths = (svg: string) => svg.match(/<path /g)?.length ?? 0;
const ends = (svg: string) => [...svg.matchAll(/ (-?[\d.]+) (-?[\d.]+)" fill="none"/g)].map((m) => `${m[1]},${m[2]}`);

test("one thread per day that has production, none for idle days", () => {
  const svg = threadPrint([0, 12, 0, 30, 5])!;
  expect(paths(svg)).toBe(3);
});

test("every thread ends at the same stitch, and there is exactly one stitch dot", () => {
  const svg = threadPrint([3, 8, 20, 1, 40, 9])!;
  expect(new Set(ends(svg)).size).toBe(1);
  expect(svg.match(/<circle /g)?.length).toBe(1);
});

test("busier days draw thicker threads", () => {
  const svg = threadPrint([1, 50])!;
  const widths = [...svg.matchAll(/stroke-width="([\d.]+)"/g)].map((m) => Number(m[1]));
  expect(widths[1]).toBeGreaterThan(widths[0]);
});

test("same data gives the same drawing", () => {
  expect(threadPrint([4, 9, 2])).toBe(threadPrint([4, 9, 2]));
});

test("no production at all draws nothing", () => {
  expect(threadPrint([])).toBeNull();
  expect(threadPrint([0, 0, 0])).toBeNull();
});

test("negative or non-finite values are treated as idle days", () => {
  expect(paths(threadPrint([-5, Number.NaN, 7])!)).toBe(1);
});
