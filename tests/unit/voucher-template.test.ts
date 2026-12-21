import { expect, test } from "vitest";
import { voucherHtml } from "@/server/pdf/templates/voucher";

const base = {
  id: "v", type: "PAYMENT" as const, number: "ص-000007", tailorId: "t", amountHalalas: 415500, description: "سحبية",
  approvedById: "m", ledgerEntryId: "l", balanceAfterHalalas: -80000, cancelled: false, pdfPath: null,
  createdAt: new Date("2026-11-30T21:30:00Z"), tailorName: "أحمد", approverName: "المدير",
};

test("voucher shows number, words, Riyadh date, balance; no stamp", () => {
  const h = voucherHtml(base);
  expect(h).toContain("ص-000007");
  expect(h).toContain("أربعة آلاف ومئة وخمسة وخمسون ريالًا فقط لا غير");
  expect(h).toContain("2026-12-01");
  expect(h).toContain('<bdi dir="ltr">-800.00</bdi> ر.س');
  expect(h).toContain("سند صرف");
  expect(h).not.toContain("ملغى");
});

test("cancelled voucher carries the stamp; names are escaped", () => {
  const h = voucherHtml({ ...base, cancelled: true, tailorName: "<b>x</b>" });
  expect(h).toContain("ملغى");
  expect(h).not.toContain("<b>x</b>");
});
