import { normalizeDigits } from "./digits";

/** Positive whole quantity, accepting Arabic-Indic digits; null otherwise. */
export function parseQuantity(input: string | number): number | null {
  const s = normalizeDigits(String(input)).trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && Number.isSafeInteger(n) ? n : null;
}

/** SAR text → halalas (integer). Accepts Arabic digits, ٫ decimal, thousands commas; max 2 decimals. */
export function parseSar(input: string): number | null {
  const s = normalizeDigits(input).replace(/٫/g, ".").replace(/[,،\s]/g, "").trim();
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

/** halalas → "4,155.00 ر.س" */
export function formatSar(halalas: number): string {
  const sign = halalas < 0 ? "-" : "";
  const abs = Math.abs(halalas);
  const whole = Math.floor(abs / 100).toLocaleString("en-US");
  return `${sign}${whole}.${String(abs % 100).padStart(2, "0")} ر.س`;
}
