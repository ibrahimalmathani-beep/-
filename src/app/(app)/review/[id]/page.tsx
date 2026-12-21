import { notFound } from "next/navigation";
import { getActor } from "@/server/auth/actor";
import { assertCan } from "@/server/permissions";
import { prisma } from "@/server/db";
import { getProductionEntry } from "@/server/services/production";
import { getBalance } from "@/server/services/ledger";
import { rejectProductionAction } from "@/app/actions/staff";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ReviewForm } from "@/components/ReviewForm";
import { Amount, DateTime, Page, Section, StitchStatus, TextArea } from "@/components/ui";
import { DomainError } from "@/server/errors";

export default async function ReviewEntry({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  assertCan(actor, "production.review");
  const { id } = await params;
  const entry = await getProductionEntry(actor, id).catch((e) => {
    if (e instanceof DomainError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const items = await prisma.item.findMany({ where: { id: { in: entry.lines.map((l) => l.itemId).filter((x): x is string => !!x) } } });
  const price = new Map(items.map((i) => [i.id, i.priceHalalas]));
  const bal = await getBalance(entry.tailorId);
  return (
    <Page title={`مراجعة: ${entry.tailor?.name ?? ""}`} back="/review">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-stone-600">
        <span>اليوم <bdi dir="ltr">{entry.dayKey}</bdi></span>
        <span>أُرسل <DateTime d={entry.createdAt} /></span>
        <span>رصيده الحالي <Amount halalas={bal.amountHalalas} /></span>
      </div>
      {entry.note && <p className="mb-4 rounded-xl bg-white px-3 py-2">ملاحظة الخياط: {entry.note}</p>}
      {entry.status !== "PENDING" ? (
        <Section><StitchStatus status={entry.status} /><p className="mt-2">تمت مراجعة هذا التسجيل.</p></Section>
      ) : (
        <>
          <Section>
            <ReviewForm
              entryId={entry.id}
              lines={entry.lines.map((l) => {
                const p = l.itemId ? price.get(l.itemId) : undefined;
                return { id: l.id, itemName: l.itemName, qtySubmitted: l.qtySubmitted, catalogPrice: p ? (p / 100).toFixed(2) : null, isNew: !l.itemId };
              })}
            />
          </Section>
          <details className="rounded-2xl bg-white p-4">
            <summary className="min-h-11 cursor-pointer font-medium text-red-800">رفض التسجيل كاملًا</summary>
            <ActionForm action={rejectProductionAction} className="mt-3">
              <input type="hidden" name="entryId" value={entry.id} />
              <TextArea label="سبب الرفض" name="reason" required />
              <SubmitButton variant="danger" className="w-full">رفض</SubmitButton>
            </ActionForm>
          </details>
        </>
      )}
    </Page>
  );
}
