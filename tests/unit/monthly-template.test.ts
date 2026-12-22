import { expect, test } from "vitest";
import { monthlyReportHtml } from "@/server/pdf/templates/monthly-report";
import type { MonthlyReportData } from "@/server/services/reports";

const base: MonthlyReportData = {
  month: "2026-11", tailorId: "t", tailorName: "أحمد", openingHalalas: 0, closingHalalas: 0, pieces: 0, productionHalalas: 0,
  byItem: [], damages: { pieces: 0, amountHalalas: 0 }, finesHalalas: 0, withdrawalsHalalas: 0, settlementsHalalas: 0, reversalsHalalas: 0,
  daily: Array(30).fill(0),
};

test("a month with production shows its fingerprint", () => {
  const html = monthlyReportHtml({ ...base, pieces: 12, daily: [...Array(28).fill(0), 5, 7] });
  expect(html).toContain('class="print"');
  expect(html).toContain("بصمة إنتاج الشهر");
});

test("a month without production shows no fingerprint", () => {
  expect(monthlyReportHtml(base)).not.toContain('class="print"');
});
