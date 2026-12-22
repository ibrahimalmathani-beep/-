import { escapeHtml, pageShell, sarHtml } from "./base";
import type { MonthlyReportData } from "@/server/services/reports";
import { threadPrint } from "@/lib/brand/thread-print";

export function monthlyReportHtml(d: MonthlyReportData): string {
  const items = d.byItem.length
    ? d.byItem.map((i) => `<tr><td>${escapeHtml(i.itemName)}</td><td>${i.pieces}</td><td>${sarHtml(i.amountHalalas)}</td></tr>`).join("")
    : `<tr><td colspan="3" class="muted">لا يوجد إنتاج معتمد في هذا الشهر</td></tr>`;
  const row = (label: string, h: number, neg = false) => `<tr><th>${label}</th><td class="${neg && h ? "neg" : ""}">${neg && h ? "−" : ""}${sarHtml(h)}</td></tr>`;
  const body = `<h1>التقرير الشهري</h1><div><bdi dir="ltr">${d.month}</bdi></div><div class="muted">${escapeHtml(d.tailorName)}</div>
<!--doc-->
${fingerprint(d)}
<h3 style="color:#1C2366;margin:6px 0">الإنتاج المعتمد</h3>
<table><tr><th style="width:auto">الصنف</th><th style="width:auto">القطع</th><th style="width:auto">المبلغ</th></tr>${items}
<tr><td><b>الإجمالي</b></td><td><b>${d.pieces}</b></td><td><b>${sarHtml(d.productionHalalas)}</b></td></tr></table>
<h3 style="color:#1C2366;margin:14px 0 6px">الحركات</h3>
<table>
${row("رصيد أول الشهر", d.openingHalalas)}
${row("الإنتاج", d.productionHalalas)}
${row(`التوالف (${d.damages.pieces} قطعة)`, d.damages.amountHalalas, true)}
${row("الغرامات", d.finesHalalas, true)}
${row("السحبيات", d.withdrawalsHalalas, true)}
${row("التصفيات", d.settlementsHalalas, true)}
${d.reversalsHalalas ? row("حركات ملغاة (صافي)", d.reversalsHalalas) : ""}
<tr><th>رصيد آخر الشهر</th><td class="amount ${d.closingHalalas < 0 ? "neg" : ""}">${sarHtml(d.closingHalalas)}</td></tr>
</table>`;
  return pageShell(`التقرير الشهري ${d.month}`, body);
}

/** The month drawn as threads: one per working day, gathering at the stitch. */
function fingerprint(d: MonthlyReportData): string {
  const svg = threadPrint(d.daily, { width: 700, height: 120, tone: "light" });
  if (!svg) return "";
  const active = d.daily.filter((v) => v > 0).length;
  return `<div class="print">${svg}<div class="print-cap"><b>بصمة إنتاج الشهر</b><span>كل خيط يوم عمل، وسماكته بعدد قطعه · <bdi dir="ltr">${active}</bdi> يوم عمل</span></div></div>`;
}
