import { beforeEach, expect, test } from "vitest";
import ExcelJS from "exceljs";
import { prisma } from "@/server/db";
import { exportMonthlySummaryXlsx, generateMonthlyReport, getDashboard, getMonthlyReportData, runMonthlyReports } from "@/server/services/reports";
import { actorOf, makeUser, resetDb } from "../helpers/db";

process.env.STORAGE_DIR = "/tmp/claude-0/s/399499386162/scratchpad/storage-test";
beforeEach(resetDb);

async function entry(tailorId: string, by: string, at: string, type: "PRODUCTION" | "FINE" | "WITHDRAWAL" | "DAMAGE", pieces: number, amount: number, itemName?: string) {
  return prisma.ledgerEntry.create({ data: { tailorId, type, pieces, amountHalalas: amount, createdById: by, itemName, createdAt: new Date(at) } });
}

test("Riyadh month boundary and opening/closing", async () => {
  const t = await makeUser({ name: "أحمد" });
  const m = await makeUser({ role: "MANAGER" });
  await entry(t.id, m.id, "2026-11-15T10:00:00Z", "PRODUCTION", 10, 15000, "ثوب");
  await entry(t.id, m.id, "2026-11-30T21:30:00Z", "PRODUCTION", 4, 6000, "ثوب"); // Dec 1 Riyadh
  await entry(t.id, m.id, "2026-12-05T10:00:00Z", "FINE", 0, -1000);
  await entry(t.id, m.id, "2026-12-06T10:00:00Z", "DAMAGE", -1, -1500, "ثوب");
  const nov = await getMonthlyReportData(t.id, "2026-11");
  const dec = await getMonthlyReportData(t.id, "2026-12");
  expect(nov.byItem).toEqual([{ itemName: "ثوب", pieces: 10, amountHalalas: 15000 }]);
  expect(dec.byItem).toEqual([{ itemName: "ثوب", pieces: 4, amountHalalas: 6000 }]);
  expect(dec.openingHalalas).toBe(nov.closingHalalas);
  expect(dec).toMatchObject({ finesHalalas: 1000, damages: { pieces: 1, amountHalalas: 1500 }, closingHalalas: 18500 });
});

test("generateMonthlyReport is idempotent and sends once", async () => {
  const t = await makeUser();
  const r1 = await generateMonthlyReport(t.id, "2026-12", { send: true });
  const r2 = await generateMonthlyReport(t.id, "2026-12", { send: true });
  expect(r2.id).toBe(r1.id);
  expect(await prisma.outboxMessage.count({ where: { monthlyReportId: r1.id } })).toBe(1);
}, 60000);

test("auto-send toggle respected; manual run still sends", async () => {
  await makeUser();
  const m = await makeUser({ role: "MANAGER" });
  await prisma.setting.create({ data: { key: "monthlyReportAutoSend", value: false } });
  expect(await runMonthlyReports("2026-12")).toBe(0);
  expect(await runMonthlyReports("2026-12", { manual: true })).toBe(2); // manager also holds production.submit
  expect(await prisma.notification.count({ where: { userId: m.id, event: "monthly_summary.ready" } })).toBe(1);
}, 60000);

test("Excel summary has a row per tailor; dashboard flags negative balances", async () => {
  const a = await makeUser({ name: "أحمد" });
  const b = await makeUser({ name: "خالد" });
  const m = await makeUser({ role: "MANAGER", permissions: ["reports.view", "users.manage"] });
  await entry(a.id, m.id, "2026-12-05T10:00:00Z", "PRODUCTION", 10, 15000, "ثوب");
  await entry(b.id, m.id, "2026-12-05T10:00:00Z", "WITHDRAWAL", 0, -80000);
  const buf = await exportMonthlySummaryXlsx(actorOf(m), "2026-12");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as never);
  expect(wb.worksheets[0].rowCount).toBe(3); // header + 2
  const d = await getDashboard(actorOf(m));
  expect(d.negativeBalances).toEqual([{ tailorId: b.id, name: "خالد", amountHalalas: -80000 }]);
  expect(d.totalPositiveDueHalalas).toBe(15000);
  await expect(getDashboard(actorOf(a))).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("monthly report carries one value per day of the month for the fingerprint", async () => {
  const t = await makeUser();
  const m = await makeUser({ role: "MANAGER" });
  await entry(t.id, m.id, "2026-11-01T06:00:00Z", "PRODUCTION", 5, 7500, "ثوب");
  await entry(t.id, m.id, "2026-11-30T12:00:00Z", "PRODUCTION", 2, 3000, "ثوب");
  const nov = await getMonthlyReportData(t.id, "2026-11");
  expect(nov.daily).toHaveLength(30);
  expect(nov.daily[0]).toBe(5);
  expect(nov.daily[29]).toBe(2);
});
