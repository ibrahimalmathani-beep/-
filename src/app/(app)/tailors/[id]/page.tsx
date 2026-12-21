import { notFound } from "next/navigation";
import { getActor } from "@/server/auth/actor";
import { can } from "@/server/permissions";
import { prisma } from "@/server/db";
import { REVERSE_PERMISSION, getBalance, getStatement, type StatementRow } from "@/server/services/ledger";
import { listVouchers } from "@/server/services/vouchers";
import { reverseEntryAction } from "@/app/actions/staff";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { StatementTable } from "@/components/StatementTable";
import { Amount, LinkButton, Page, Section } from "@/components/ui";
import { formatSar } from "@/lib/money";

export default async function TailorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ all?: string; settled?: string }> }) {
  const actor = await getActor();
  const { id } = await params;
  const sp = await searchParams;
  const tailor = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, phone: true, permissions: true } });
  if (!tailor || !tailor.permissions.includes("production.submit")) notFound();
  const [bal, st, vs] = await Promise.all([
    getBalance(id),
    getStatement(actor, id, { sinceLastSettlement: !sp.all }),
    listVouchers(actor, { tailorId: id }),
  ]);
  const vmap = new Map(vs.map((v) => [v.ledgerEntryId, v]));
  const reverse = (r: StatementRow) =>
    r.type !== "REVERSAL" && can(actor, REVERSE_PERMISSION[r.type]) ? (
      <details>
        <summary className="cursor-pointer text-sm text-red-800">إلغاء</summary>
        <ActionForm action={reverseEntryAction} confirm={`إلغاء حركة بمبلغ ${formatSar(r.amountHalalas)}؟ تُسجّل حركة عكسية ويُلغى سندها إن وُجد.`} className="mt-2 w-56">
          <input type="hidden" name="entryId" value={r.id} />
          <input type="hidden" name="tailorId" value={id} />
          <label className="mb-1 block text-sm" htmlFor={`rr-${r.id}`}>سبب الإلغاء</label>
          <input id={`rr-${r.id}`} name="reason" required className="mb-2 min-h-11 w-full rounded-lg border border-stone-300 px-2" />
          <SubmitButton variant="danger" className="w-full !min-h-11 text-sm">تأكيد الإلغاء</SubmitButton>
        </ActionForm>
      </details>
    ) : null;
  return (
    <Page title={tailor.name} back="/tailors" wide>
      {sp.settled && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">تمت التصفية وصدر السند.</p>}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-4"><p className="text-stone-500">القطع المعتمدة</p><p className="text-2xl font-bold" data-testid="pieces">{bal.pieces}</p></div>
        <div className="rounded-2xl bg-white p-4"><p className="text-stone-500">الصافي المستحق</p><p className="text-2xl font-bold" data-testid="balance"><Amount halalas={bal.amountHalalas} /></p></div>
        <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1">
          {can(actor, "withdrawal.approve") && <LinkButton href={`/withdrawals/new?tailor=${id}`} variant="ghost" className="flex-1">سحبية نقدية</LinkButton>}
          {(can(actor, "damage.record") || can(actor, "fine.record")) && <LinkButton href={`/deductions/new?tailor=${id}`} variant="ghost" className="flex-1">تالف أو غرامة</LinkButton>}
          {can(actor, "settlement.perform") && <LinkButton href={`/settle/${id}`} variant="ghost" className="flex-1">تصفية الحساب</LinkButton>}
        </div>
      </div>
      <Section
        title={st.from && !sp.all ? "الحركات منذ آخر تصفية" : "كل الحركات"}
        action={<a href={sp.all ? `/tailors/${id}` : `/tailors/${id}?all=1`} className="text-sm text-indigo-brand underline">{sp.all ? "منذ آخر تصفية" : "عرض الكل"}</a>}
      >
        {st.entries.length ? <StatementTable rows={st.entries} opening={st.opening} vouchers={vmap} reverse={reverse} /> : <p className="text-stone-500">لا توجد حركات بعد.</p>}
      </Section>
    </Page>
  );
}
