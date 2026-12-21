import { getActor } from "@/server/auth/actor";
import { prisma } from "@/server/db";
import { getBalance, getStatement } from "@/server/services/ledger";
import { listMonthlyReports } from "@/server/services/reports";
import { listVouchers } from "@/server/services/vouchers";
import { StatementTable } from "@/components/StatementTable";
import { Amount, Page, Section } from "@/components/ui";

export default async function Statement({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const actor = await getActor();
  const sp = await searchParams;
  const [st, bal, vs, reports] = await Promise.all([
    getStatement(actor, actor.id, { sinceLastSettlement: !sp.all }),
    getBalance(actor.id),
    listVouchers(actor),
    listMonthlyReports(actor),
  ]);
  const vmap = new Map(vs.map((v) => [v.ledgerEntryId, v]));
  const pending = await prisma.withdrawalRequest.findFirst({ where: { tailorId: actor.id, status: "PENDING" } });
  return (
    <Page title="كشف حسابي" back="/home" wide>
      <div className="mb-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4"><p className="text-stone-500">القطع المعتمدة</p><p className="text-2xl font-bold">{bal.pieces}</p></div>
        <div className="rounded-2xl bg-white p-4"><p className="text-stone-500">الصافي المستحق</p><p className="text-2xl font-bold"><Amount halalas={bal.amountHalalas} /></p></div>
      </div>
      {pending && <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-amber-900">طلب سحبية بانتظار الاعتماد: <Amount halalas={pending.amountHalalas} /></p>}
      <Section
        title={st.from && !sp.all ? "الحركات منذ آخر تصفية" : "كل الحركات"}
        action={
          <div className="flex gap-3 text-sm">
            <a href={sp.all ? "/statement" : "/statement?all=1"} className="text-indigo-brand underline">{sp.all ? "منذ آخر تصفية" : "عرض الكل"}</a>
            <a href={`/api/export/statement${sp.all ? "?all=1" : ""}`} className="text-indigo-brand underline">تنزيل Excel</a>
          </div>
        }
      >
        {st.entries.length ? <StatementTable rows={st.entries} opening={st.opening} vouchers={vmap} /> : <p className="text-stone-500">لا توجد حركات بعد.</p>}
      </Section>
      {reports.length > 0 && (
        <Section title="التقارير الشهرية">
          <ul className="flex flex-wrap gap-2">
            {reports.map((r) => <li key={r.id}><a href={`/monthly/${r.id}`} className="inline-block rounded-lg border border-indigo-brand/30 px-3 py-2 text-indigo-brand"><bdi dir="ltr">{r.month}</bdi></a></li>)}
          </ul>
        </Section>
      )}
    </Page>
  );
}
