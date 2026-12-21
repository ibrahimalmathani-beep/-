const ONES = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة"];
const TEENS = ["عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
const TENS = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const HUNDREDS = ["", "مئة", "مئتان", "ثلاثمئة", "أربعمئة", "خمسمئة", "ستمئة", "سبعمئة", "ثمانمئة", "تسعمئة"];

function under100(n: number): string {
  if (n < 10) return ONES[n];
  if (n < 20) return TEENS[n - 10];
  const o = n % 10, t = Math.floor(n / 10);
  return o ? `${ONES[o]} و${TENS[t]}` : TENS[t];
}

/** 1..999; `construct` uses the dual-construct form (مئتا) when nothing follows the hundreds. */
function under1000(n: number, construct: boolean): string {
  const h = Math.floor(n / 100), r = n % 100;
  const parts: string[] = [];
  if (h) parts.push(h === 2 && !r && construct ? "مئتا" : HUNDREDS[h]);
  if (r) parts.push(under100(r));
  return parts.join(" و");
}

/** Scale group (thousands/millions) words. `last` = nothing follows this group. */
function scale(n: number, one: string, dual: string, dualConstruct: string, plural: string, last: boolean): string {
  if (n === 1) return one;
  if (n === 2) return last ? dualConstruct : dual;
  const r = n % 100;
  const noun = r >= 3 && r <= 10 ? plural : one;
  return `${under1000(n, false)} ${noun}`;
}

function riyalNoun(n: number): string {
  const r = n % 100;
  if (r >= 3 && r <= 10) return "ريالات";
  if (r >= 11) return "ريالًا";
  return "ريال";
}

function integerWords(n: number): string {
  const m = Math.floor(n / 1_000_000), t = Math.floor(n / 1000) % 1000, u = n % 1000;
  const parts: string[] = [];
  if (m) parts.push(scale(m, "مليون", "مليونان", "مليونا", "ملايين", !t && !u));
  if (t) parts.push(scale(t, "ألف", "ألفان", "ألفا", "آلاف", !u));
  if (u) parts.push(under1000(u, true));
  return parts.join(" و");
}

/** Amount in halalas → Arabic words, e.g. 415500 → "أربعة آلاف ومئة وخمسة وخمسون ريالًا". */
export function amountToArabicWords(halalas: number): string {
  const riyals = Math.floor(Math.abs(halalas) / 100);
  const hal = Math.abs(halalas) % 100;
  let out = "";
  if (riyals === 1) out = "ريال واحد";
  else if (riyals === 2) out = "ريالان";
  else if (riyals > 0) out = `${integerWords(riyals)} ${riyalNoun(riyals)}`;
  if (hal) out = out ? `${out} و${under100(hal)} هللة` : `${under100(hal)} هللة`;
  return out || "صفر ريال";
}
