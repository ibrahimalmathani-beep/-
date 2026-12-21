import { expect, test } from "vitest";
import { formatSar, parseQuantity, parseSar } from "@/lib/money";

test("parseQuantity", () => {
  expect(parseQuantity("١٢")).toBe(12);
  expect(parseQuantity(7)).toBe(7);
  expect(parseQuantity("0")).toBeNull();
  expect(parseQuantity("2.5")).toBeNull();
  expect(parseQuantity("-3")).toBeNull();
  expect(parseQuantity("")).toBeNull();
});

test("parseSar", () => {
  expect(parseSar("15")).toBe(1500);
  expect(parseSar("١٥٫٥")).toBe(1550);
  expect(parseSar("1,234.5")).toBe(123450);
  expect(parseSar("1.234")).toBeNull();
  expect(parseSar("abc")).toBeNull();
});

test("formatSar", () => {
  expect(formatSar(415500)).toBe("4,155.00 ر.س");
  expect(formatSar(-80000)).toBe("-800.00 ر.س");
  expect(formatSar(0)).toBe("0.00 ر.س");
});
