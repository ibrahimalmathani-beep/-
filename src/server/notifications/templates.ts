import { formatSar } from "@/lib/money";

export type NotificationEvent =
  | "production.submitted"
  | "production.approved"
  | "production.adjusted"
  | "production.rejected"
  | "withdrawal.requested"
  | "withdrawal.overdraft_requested"
  | "withdrawal.approved"
  | "withdrawal.rejected"
  | "damage.recorded"
  | "fine.recorded"
  | "decision.issued"
  | "ledger.reversed"
  | "settlement.done"
  | "monthly_report.ready"
  | "monthly_summary.ready"
  | "whatsapp.disconnected";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type NotificationData = Record<string, any>;

type Rendered = { title: string; body: string; link?: string };

const sar = (h: unknown) => formatSar(Number(h ?? 0));
const by = (d: NotificationData) => (d.actorName ? `\nبواسطة: ${d.actorName}` : "");
const bal = (d: NotificationData) => (d.balanceHalalas !== undefined ? `\nرصيدك الآن: ${sar(d.balanceHalalas)}` : "");
const lines = (ls: { itemName: string; qty?: number; unitPriceHalalas?: number }[] = []) =>
  ls.map((l) => `• ${l.itemName} × ${l.qty}${l.unitPriceHalalas ? ` (${sar(l.unitPriceHalalas)} للقطعة)` : ""}`).join("\n");

const T: Record<NotificationEvent, (d: NotificationData) => Rendered> = {
  "production.submitted": (d) => ({
    title: "📥 تسجيل إنتاج جديد",
    body: `${d.tailorName} سجّل إنتاج يوم ${d.dayKey}:\n${lines(d.lines)}`,
    link: d.entryId ? `/review/${d.entryId}` : "/review",
  }),
  "production.approved": (d) => ({
    title: "✅ تم قبول إنتاجك",
    body: `إنتاج يوم ${d.dayKey}:\n${lines(d.lines)}\nالمبلغ المضاف: ${sar(d.totalHalalas)}${bal(d)}${by(d)}`,
    link: "/production",
  }),
  "production.adjusted": (d) => ({
    title: "✏️ تم تصحيح إنتاجك واعتماده",
    body:
      `${(d.lines ?? []).map((l: { itemName: string; before: number; after: number }) => `• ${l.itemName}: ${l.before} ← ${l.after}`).join("\n")}` +
      `\nسبب التصحيح: ${d.reason}${d.totalHalalas !== undefined ? `\nالمبلغ المضاف: ${sar(d.totalHalalas)}` : ""}${bal(d)}${by(d)}`,
    link: "/production",
  }),
  "production.rejected": (d) => ({
    title: "❌ تم رفض تسجيل الإنتاج",
    body: `تسجيل يوم ${d.dayKey} لم يُعتمد.\nالسبب: ${d.reason}${by(d)}`,
    link: "/production",
  }),
  "withdrawal.requested": (d) => ({
    title: "💵 طلب سحبية",
    body: `${d.tailorName} يطلب ${sar(d.amountHalalas)}\nالرصيد المتاح: ${sar(d.availableHalalas)}${d.reason ? `\nالسبب: ${d.reason}` : ""}`,
    link: d.id ? `/withdrawals/${d.id}` : "/withdrawals",
  }),
  "withdrawal.overdraft_requested": (d) => ({
    title: "⚠️ طلب سحبية أعلى من الرصيد",
    body: `${d.tailorName}\nالمتاح: ${sar(d.availableHalalas)} | المطلوب: ${sar(d.amountHalalas)} | الفرق: ${sar(d.differenceHalalas)}\nالاعتماد بيد المدير`,
    link: d.id ? `/withdrawals/${d.id}` : "/withdrawals",
  }),
  "withdrawal.approved": (d) => ({
    title: "✅ تم اعتماد سحبيتك",
    body: `المبلغ: ${sar(d.amountHalalas)}\nرقم السند: ${d.voucherNumber}${bal(d)}${by(d)}`,
    link: "/statement",
  }),
  "withdrawal.rejected": (d) => ({
    title: "❌ تم رفض طلب السحبية",
    body: `المبلغ: ${sar(d.amountHalalas)}${d.note ? `\nالسبب: ${d.note}` : ""}${by(d)}`,
    link: "/statement",
  }),
  "damage.recorded": (d) => ({
    title: "🧵 تسجيل تالف",
    body: `${d.itemName} × ${d.qty} = ${sar(d.amountHalalas)}${d.note ? `\nملاحظة: ${d.note}` : ""}\nرقم السند: ${d.voucherNumber}${bal(d)}${by(d)}`,
    link: "/statement",
  }),
  "fine.recorded": (d) => ({
    title: "📄 تسجيل غرامة",
    body: `المبلغ: ${sar(d.amountHalalas)}\nالسبب: ${d.reason}${d.voucherNumber ? `\nرقم السند: ${d.voucherNumber}` : ""}${bal(d)}${by(d)}`,
    link: "/statement",
  }),
  "decision.issued": (d) => ({
    title: `📢 قرار إداري: ${d.title}`,
    body: d.body ? String(d.body) : "",
    link: "/decisions",
  }),
  "ledger.reversed": (d) => ({
    title: "↩️ تم إلغاء حركة في حسابك",
    body: `${d.typeLabel ?? "حركة"}${d.pieces ? ` (${d.pieces} قطعة)` : ""} بمبلغ ${sar(d.amountHalalas)}\nالسبب: ${d.reason}${bal(d)}${by(d)}`,
    link: "/statement",
  }),
  "settlement.done": (d) => ({
    title: "🧾 تمت تصفية حسابك",
    body: `المبلغ المصروف: ${sar(d.amountHalalas)}\nرقم السند: ${d.voucherNumber}${by(d)}`,
    link: "/statement",
  }),
  "monthly_report.ready": (d) => ({
    title: `📊 تقريرك الشهري ${d.month}`,
    body: `القطع المعتمدة: ${d.pieces ?? 0}\nالرصيد آخر الشهر: ${sar(d.closingHalalas)}`,
    link: "/statement",
  }),
  "monthly_summary.ready": (d) => ({
    title: `📊 ملخص شهر ${d.month}`,
    body: `تم إعداد التقارير الشهرية لـ ${d.tailors} خياط.`,
    link: "/reports",
  }),
  "whatsapp.disconnected": () => ({
    title: "⚠️ انقطع اتصال الواتساب",
    body: "الرسائل محفوظة في الطابور وستُرسل بعد إعادة الربط. افتح الإعدادات لمسح رمز QR.",
    link: "/settings",
  }),
};

export function render(event: NotificationEvent, data: NotificationData): Rendered {
  return T[event](data);
}
