import type { Voucher, VoucherType } from "@prisma/client";
import { amountToArabicWords } from "@/lib/tafqeet";
import { riyadhDayKey } from "@/lib/time";
import { escapeHtml, pageShell, sarHtml } from "./base";

export const VOUCHER_TITLES: Record<VoucherType, string> = { PAYMENT: "سند صرف", DEDUCTION: "سند خصم", SETTLEMENT: "سند تصفية" };

function riyadhTime(d: Date) {
  return new Date(d.getTime() + 3 * 3600_000).toISOString().slice(11, 16);
}

export function voucherHtml(v: Voucher & { tailorName: string; approverName: string }): string {
  const title = VOUCHER_TITLES[v.type];
  const neg = v.balanceAfterHalalas < 0 ? " neg" : "";
  const body = `<h1>${title}</h1><div>${escapeHtml(v.number)}</div><div class="muted"><bdi dir="ltr">${riyadhDayKey(v.createdAt)} ${riyadhTime(v.createdAt)}</bdi></div>
<!--doc-->
<table>
<tr><th>الخياط</th><td>${escapeHtml(v.tailorName)}</td></tr>
<tr><th>المبلغ</th><td><span class="amount">${sarHtml(v.amountHalalas)}</span></td></tr>
<tr><th>المبلغ كتابةً</th><td>${amountToArabicWords(v.amountHalalas)} فقط لا غير</td></tr>
<tr><th>البيان</th><td>${escapeHtml(v.description)}</td></tr>
<tr><th>المعتمِد</th><td>${escapeHtml(v.approverName)}</td></tr>
<tr><th>الرصيد بعد الحركة</th><td><span class="${neg}">${sarHtml(v.balanceAfterHalalas)}</span></td></tr>
</table>
<div class="sign"><div>توقيع المستلم</div><div>توقيع المعتمِد</div></div>
${v.cancelled ? '<div class="stamp">ملغى</div>' : ""}`;
  return pageShell(`${title} ${v.number}`, body);
}
