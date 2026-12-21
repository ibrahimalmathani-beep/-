import { getActor } from "@/server/auth/actor";
import { prisma } from "@/server/db";
import { listAudit } from "@/server/services/audit-log";
import { DateTime, Page, Section, Select } from "@/components/ui";

const ACTIONS: Record<string, string> = {
  "user.create": "إنشاء مستخدم", "user.update": "تعديل مستخدم", "user.reset_password": "إعادة تعيين كلمة مرور",
  "user.change_password": "تغيير كلمة المرور", "item.create": "إضافة صنف", "item.update": "تعديل صنف",
  "production.submit": "تسجيل إنتاج", "production.cancel": "إلغاء تسجيل إنتاج", "production.approve": "اعتماد إنتاج",
  "production.adjust": "اعتماد إنتاج بعد تعديل", "production.reject": "رفض إنتاج", "withdrawal.request": "طلب سحبية",
  "withdrawal.approve": "اعتماد سحبية", "withdrawal.reject": "رفض سحبية", "damage.record": "تسجيل تالف",
  "fine.record": "تسجيل غرامة", "settlement.perform": "تصفية حساب", "ledger.reverse": "إلغاء حركة",
  "decision.issue": "إصدار قرار", "decision.archive": "أرشفة قرار", "setting.update": "تعديل إعداد", "whatsapp.relink": "طلب ربط واتساب جديد",
};
const ENTITIES: Record<string, string> = {
  User: "المستخدمون", Item: "الأصناف", ProductionEntry: "الإنتاج", WithdrawalRequest: "السحبيات", LedgerEntry: "الحركات المالية",
  Decision: "القرارات", Setting: "الإعدادات", WhatsAppState: "الواتساب",
};

function detail(action: string, data: unknown): string {
  const d = (data ?? {}) as Record<string, unknown>;
  if (typeof d.reason === "string" && d.reason) return `السبب: ${d.reason}`;
  if (typeof d.voucher === "string") return `سند ${d.voucher}`;
  if (action === "user.update" && d.patch && typeof d.patch === "object") return `الحقول: ${Object.keys(d.patch).join("، ")}`;
  if (typeof d.title === "string") return d.title;
  return "";
}

export default async function Audit({ searchParams }: { searchParams: Promise<{ actor?: string; entity?: string; day?: string }> }) {
  const actor = await getActor();
  const sp = await searchParams;
  const rows = await listAudit(actor, { actorId: sp.actor, entity: sp.entity, day: sp.day });
  const users = await prisma.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
  const names = new Map(users.map((u) => [u.id, u.name]));
  const subject = (entity: string, id: string) => (entity === "User" ? names.get(id) ?? "" : "");
  return (
    <Page title="سجل العمليات" back="/home" wide>
      <form className="mb-4 grid grid-cols-1 gap-x-3 rounded-2xl bg-white p-4 sm:grid-cols-4 sm:items-end">
        <Select label="المنفّذ" name="actor" defaultValue={sp.actor ?? ""}>
          <option value="">الكل</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </Select>
        <Select label="النوع" name="entity" defaultValue={sp.entity ?? ""}>
          <option value="">الكل</option>
          {Object.entries(ENTITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <div className="mb-4">
          <label htmlFor="f-day" className="mb-1 block font-medium">اليوم</label>
          <input id="f-day" type="date" name="day" defaultValue={sp.day} className="min-h-12 w-full rounded-xl border border-stone-300 px-3" />
        </div>
        <button className="mb-4 min-h-12 rounded-xl bg-indigo-brand px-5 text-white">تصفية</button>
      </form>
      <Section>
        {rows.length === 0 ? <p className="text-stone-500">لا توجد عمليات بهذه التصفية.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-right">
              <thead className="border-b border-stone-200 text-sm text-stone-500">
                <tr><th className="py-2">الوقت</th><th>المنفّذ</th><th>العملية</th><th>التفاصيل</th></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 align-top"><DateTime d={r.createdAt} /></td>
                    <td className="align-top">{r.actorName}</td>
                    <td className="align-top">{ACTIONS[r.action] ?? r.action}{subject(r.entity, r.entityId) && <span className="text-stone-600"> — {subject(r.entity, r.entityId)}</span>}</td>
                    <td className="align-top text-sm text-stone-600">{detail(r.action, r.data)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </Page>
  );
}
