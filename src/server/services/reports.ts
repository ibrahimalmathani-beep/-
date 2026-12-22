import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import type { MonthlyReport } from "@prisma/client";
import { prisma } from "../db";
import { assertCan, type Actor } from "../permissions";
import { notify } from "../notifications/notify";
import { dailyApprovedPieces, getStatement, LEDGER_LABELS } from "./ledger";
import { listTailors } from "./users";
import { getSetting } from "./settings";
import { storageDir } from "./vouchers";
import { renderPdf } from "../pdf/render";
import { monthlyReportHtml } from "../pdf/templates/monthly-report";
import { riyadhDayKey, riyadhMonthRange } from "@/lib/time";

export type MonthlyReportData = {
  month: string;
  tailorId: string;
  tailorName: string;
  openingHalalas: number;
  closingHalalas: number;
  pieces: number;
  productionHalalas: number;
  byItem: { itemName: string; pieces: number; amountHalalas: number }[];
  damages: { pieces: number; amountHalalas: number };
  finesHalalas: number;
  withdrawalsHalalas: number;
  settlementsHalalas: number;
  reversalsHalalas: number;
  /** Approved pieces per day of the month, for the production fingerprint. */
  daily: number[];
};

export async function getMonthlyReportData(tailorId: string, month: string): Promise<MonthlyReportData> {
  const { start, end } = riyadhMonthRange(month);
  const [tailor, before, rows] = await Promise.all([
    prisma.user.findUnique({ where: { id: tailorId }, select: { name: true } }),
    prisma.ledgerEntry.aggregate({ where: { tailorId, createdAt: { lt: start } }, _sum: { amountHalalas: true } }),
    prisma.ledgerEntry.findMany({ where: { tailorId, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: "asc" } }),
  ]);
  const opening = before._sum.amountHalalas ?? 0;
  const byItem = new Map<string, { itemName: string; pieces: number; amountHalalas: number }>();
  const d: MonthlyReportData = {
    month, tailorId, tailorName: tailor?.name ?? "", openingHalalas: opening, closingHalalas: opening, pieces: 0, productionHalalas: 0,
    byItem: [], damages: { pieces: 0, amountHalalas: 0 }, finesHalalas: 0, withdrawalsHalalas: 0, settlementsHalalas: 0, reversalsHalalas: 0,
    daily: await dailyApprovedPieces(tailorId, Math.round((end.getTime() - start.getTime()) / 86_400_000), new Date(end.getTime() - 1)),
  };
  for (const r of rows) {
    d.closingHalalas += r.amountHalalas;
    switch (r.type) {
      case "PRODUCTION": {
        const k = r.itemName ?? "—";
        const cur = byItem.get(k) ?? { itemName: k, pieces: 0, amountHalalas: 0 };
        cur.pieces += r.pieces;
        cur.amountHalalas += r.amountHalalas;
        byItem.set(k, cur);
        d.pieces += r.pieces;
        d.productionHalalas += r.amountHalalas;
        break;
      }
      case "DAMAGE":
        d.damages.pieces += -r.pieces;
        d.damages.amountHalalas += -r.amountHalalas;
        break;
      case "FINE": d.finesHalalas += -r.amountHalalas; break;
      case "WITHDRAWAL": d.withdrawalsHalalas += -r.amountHalalas; break;
      case "SETTLEMENT": d.settlementsHalalas += -r.amountHalalas; break;
      case "REVERSAL": d.reversalsHalalas += r.amountHalalas; break;
    }
  }
  d.byItem = [...byItem.values()].sort((a, b) => b.pieces - a.pieces);
  return d;
}

export async function generateMonthlyReport(tailorId: string, month: string, opts: { send: boolean }): Promise<MonthlyReport> {
  let report = await prisma.monthlyReport.upsert({ where: { tailorId_month: { tailorId, month } }, create: { tailorId, month }, update: {} });
  const data = await getMonthlyReportData(tailorId, month);
  const file = path.join(storageDir(), "reports", month, `${tailorId}.pdf`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, await renderPdf(monthlyReportHtml(data)));
  report = await prisma.monthlyReport.update({ where: { id: report.id }, data: { pdfPath: file } });
  if (opts.send) {
    const claimed = await prisma.monthlyReport.updateMany({ where: { id: report.id, sentAt: null }, data: { sentAt: new Date() } });
    if (claimed.count) {
      await notify(prisma, "monthly_report.ready", { month, pieces: data.pieces, closingHalalas: data.closingHalalas }, { userIds: [tailorId] }, { monthlyReportId: report.id });
    }
  }
  return prisma.monthlyReport.findUniqueOrThrow({ where: { id: report.id } });
}

/** Generate (and send) every active tailor's report for a month. Returns how many were processed. */
export async function runMonthlyReports(month: string, opts: { manual?: boolean; actor?: Actor } = {}): Promise<number> {
  if (opts.actor) assertCan(opts.actor, "reports.view");
  if (!opts.manual && !(await getSetting("monthlyReportAutoSend"))) return 0;
  const tailors = await listTailors();
  for (const t of tailors) await generateMonthlyReport(t.id, month, { send: true });
  await notify(prisma, "monthly_summary.ready", { month, tailors: tailors.length }, { permission: "reports.view" });
  return tailors.length;
}

export async function listMonthlyReports(actor: Actor, tailorId?: string) {
  const id = tailorId && tailorId !== actor.id ? (assertCan(actor, "reports.view"), tailorId) : actor.id;
  return prisma.monthlyReport.findMany({ where: { tailorId: id, pdfPath: { not: null } }, orderBy: { month: "desc" } });
}

function sheet(wb: ExcelJS.Workbook, name: string, columns: { header: string; key: string; width?: number }[]) {
  const ws = wb.addWorksheet(name, { views: [{ rightToLeft: true }] });
  ws.columns = columns.map((c) => ({ width: 16, ...c }));
  ws.getRow(1).font = { bold: true };
  return ws;
}

const sar = (h: number) => h / 100;

export async function exportMonthlySummaryXlsx(actor: Actor, month: string): Promise<Buffer> {
  assertCan(actor, "reports.view");
  const wb = new ExcelJS.Workbook();
  const ws = sheet(wb, `ملخص ${month}`, [
    { header: "الخياط", key: "name", width: 24 }, { header: "القطع", key: "pieces" }, { header: "الإنتاج (ر.س)", key: "prod" },
    { header: "التوالف (ر.س)", key: "dmg" }, { header: "الغرامات (ر.س)", key: "fine" }, { header: "السحبيات (ر.س)", key: "wd" },
    { header: "التصفيات (ر.س)", key: "set" }, { header: "رصيد أول الشهر", key: "open" }, { header: "رصيد آخر الشهر", key: "close" },
  ]);
  for (const t of await listTailors()) {
    const d = await getMonthlyReportData(t.id, month);
    ws.addRow({
      name: d.tailorName, pieces: d.pieces, prod: sar(d.productionHalalas), dmg: sar(d.damages.amountHalalas), fine: sar(d.finesHalalas),
      wd: sar(d.withdrawalsHalalas), set: sar(d.settlementsHalalas), open: sar(d.openingHalalas), close: sar(d.closingHalalas),
    });
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function exportStatementXlsx(actor: Actor, tailorId: string, opts: { from?: Date; to?: Date; sinceLastSettlement?: boolean } = {}): Promise<Buffer> {
  const st = await getStatement(actor, tailorId, opts);
  const wb = new ExcelJS.Workbook();
  const ws = sheet(wb, "كشف حساب", [
    { header: "التاريخ", key: "date" }, { header: "النوع", key: "type" }, { header: "البيان", key: "note", width: 30 },
    { header: "القطع", key: "pieces" }, { header: "المبلغ (ر.س)", key: "amount" }, { header: "الرصيد (ر.س)", key: "running" },
  ]);
  ws.addRow({ date: "", type: "رصيد افتتاحي", note: "", pieces: "", amount: "", running: sar(st.opening) });
  for (const e of st.entries) {
    ws.addRow({
      date: riyadhDayKey(e.createdAt), type: LEDGER_LABELS[e.type] + (e.reversed ? " (ملغاة)" : ""),
      note: [e.itemName, e.note].filter(Boolean).join(" — "), pieces: e.pieces, amount: sar(e.amountHalalas), running: sar(e.runningHalalas),
    });
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function getDashboard(actor: Actor) {
  assertCan(actor, "reports.view");
  const today = riyadhDayKey(new Date());
  const dayStart = new Date(Date.parse(`${today}T00:00:00Z`) - 3 * 3600_000);
  const { start: monthStart } = riyadhMonthRange(today.slice(0, 7));
  const [todayP, monthP, balances, pendingProduction, pendingWithdrawals, tailors] = await Promise.all([
    prisma.ledgerEntry.aggregate({ where: { type: "PRODUCTION", createdAt: { gte: dayStart } }, _sum: { pieces: true } }),
    prisma.ledgerEntry.aggregate({ where: { type: "PRODUCTION", createdAt: { gte: monthStart } }, _sum: { pieces: true } }),
    prisma.ledgerEntry.groupBy({ by: ["tailorId"], _sum: { amountHalalas: true } }),
    prisma.productionEntry.count({ where: { status: "PENDING" } }),
    prisma.withdrawalRequest.count({ where: { status: "PENDING" } }),
    prisma.user.findMany({ select: { id: true, name: true } }),
  ]);
  const names = new Map(tailors.map((u) => [u.id, u.name]));
  const amounts = balances.map((b) => ({ tailorId: b.tailorId, name: names.get(b.tailorId) ?? "", amountHalalas: b._sum.amountHalalas ?? 0 }));
  return {
    todayApprovedPieces: todayP._sum.pieces ?? 0,
    monthApprovedPieces: monthP._sum.pieces ?? 0,
    totalPositiveDueHalalas: amounts.filter((a) => a.amountHalalas > 0).reduce((s, a) => s + a.amountHalalas, 0),
    negativeBalances: amounts.filter((a) => a.amountHalalas < 0).sort((a, b) => a.amountHalalas - b.amountHalalas),
    pendingProduction,
    pendingWithdrawals,
  };
}

/** All tailors with current balances, for supervisor/manager lists. */
export async function listTailorBalances(actor: Actor) {
  if (!actor.permissions.some((p) => ["reports.view", "production.review", "withdrawal.approve", "settlement.perform"].includes(p))) {
    assertCan(actor, "reports.view");
  }
  const [tailors, sums] = await Promise.all([
    listTailors(),
    prisma.ledgerEntry.groupBy({ by: ["tailorId"], _sum: { amountHalalas: true, pieces: true } }),
  ]);
  const m = new Map(sums.map((s) => [s.tailorId, s._sum]));
  return tailors.map((t) => ({ id: t.id, name: t.name, phone: t.phone, pieces: m.get(t.id)?.pieces ?? 0, amountHalalas: m.get(t.id)?.amountHalalas ?? 0 }));
}
