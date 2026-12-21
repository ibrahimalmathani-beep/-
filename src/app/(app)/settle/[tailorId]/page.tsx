import { notFound } from "next/navigation";
import { getActor } from "@/server/auth/actor";
import { assertCan } from "@/server/permissions";
import { prisma } from "@/server/db";
import { getSettlementPreview } from "@/server/services/settlement";
import { LEDGER_LABELS } from "@/server/services/ledger";
import { settleAction } from "@/app/actions/staff";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Amount, Page, Section, TextArea, riyadhDateTime } from "@/components/ui";
import { formatSar } from "@/lib/money";

export default async function Settle({ params }: { params: Promise<{ tailorId: string }> }) {
  const actor = await getActor();
  assertCan(actor, "settlement.perform");
  const { tailorId } = await params;
  const tailor = await prisma.user.findUnique({ where: { id: tailorId }, select: { name: true } });
  if (!tailor) notFound();
  const p = await getSettlementPreview(actor, tailorId);
  const rows = Object.entries(p.totals);
  return (
    <Page title={`تصفية حساب ${tailor.name}`} back={`/tailors/${tailorId}`}>
      <Section title={p.since ? `منذ آخر تصفية (${riyadhDateTime(p.since)})` : "منذ بداية الحساب"}>
        <ul className="mb-4 divide-y divide-stone-100">
          {rows.map(([type, t]) => (
            <li key={type} className="flex justify-between py-2">
              <span>{LEDGER_LABELS[type as keyof typeof LEDGER_LABELS]}{t!.pieces ? ` (${t!.pieces} قطعة)` : ""}</span>
              <Amount halalas={t!.amountHalalas} />
            </li>
          ))}
        </ul>
        <div className="mb-4 flex items-baseline justify-between rounded-xl bg-indigo-brand px-4 py-3 text-white">
          <span>الصافي المستحق</span>
          <span className="text-2xl font-bold"><bdi dir="ltr">{formatSar(p.netHalalas).split(" ")[0]}</bdi> ر.س</span>
        </div>
        {p.netHalalas <= 0 ? (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900">لا يوجد رصيد مستحق للتصفية.</p>
        ) : (
          <ActionForm action={settleAction} confirm={`تصفية حساب ${tailor.name} بصرف ${formatSar(p.netHalalas)}؟ يصدر سند تصفية ويصبح الرصيد صفرًا.`}>
            <input type="hidden" name="tailorId" value={tailorId} />
            <TextArea label="ملاحظة (اختياري)" name="note" />
            <SubmitButton className="w-full">تصفية وإصدار السند</SubmitButton>
          </ActionForm>
        )}
      </Section>
    </Page>
  );
}
