import { describe, expect, test } from "vitest";
import { normalizeDigits, normalizePhone } from "@/lib/digits";

describe("normalizeDigits", () => {
  test("maps Arabic-Indic and Persian digits to Western", () => {
    expect(normalizeDigits("٠١٢٣٤٥٦٧٨٩")).toBe("0123456789");
    expect(normalizeDigits("۱۲۳")).toBe("123");
  });
});

describe("normalizePhone", () => {
  test("accepts Arabic-Indic digits with spaces", () => expect(normalizePhone("٠٥٥ ١٢٣ ٤٥٦٧")).toBe("966551234567"));
  test("accepts +966 with dashes", () => expect(normalizePhone("+966 55-123-4567")).toBe("966551234567"));
  test("accepts 00966", () => expect(normalizePhone("00966551234567")).toBe("966551234567"));
  test("accepts bare 9 digits", () => expect(normalizePhone("551234567")).toBe("966551234567"));
  test("rejects non-mobile", () => expect(normalizePhone("0451234567")).toBeNull());
  test("rejects garbage", () => expect(normalizePhone("abc")).toBeNull());
});
