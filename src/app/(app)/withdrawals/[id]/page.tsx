import { Icon } from "@/components/Icon";
import { notFound } from "next/navigation";
import { getActor } from "@/server/auth/actor";
import { getWithdrawalPreview } from "@/server/services/withdrawals";
import { decideWithdrawalAction } from "@/app/actions/staff";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Amount, DateTime, Page, Section, TextArea } from "@/components/ui";
import { DomainError } from "@/server/errors";
import { formatSar } from "@/lib/money";

export default async function WithdrawalDetail({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  const { id } = await params;
  const p = await getWithdrawalPreview(actor, id).catch((e) => {
    if (e instanceof DomainError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const w = p.request;
  return (
    <Page title={`سحبية: ${p.tailorName}`} back="/withdrawals">
      <Section>
        <dl className="grid grid-cols-2 gap-y-3">
          <dt className="text-stone-500">المبلغ المطلوب</dt><dd className="text-xl font-bold"><Amount halalas={w.amountHalalas} /></dd>
          <dt className="text-stone-500">الرصيد الحالي</dt><dd className="text-xl font-bold"><Amount halalas={p.currentBalanceHalalas} /></dd>
          <dt className="text-stone-500">وقت الطلب</dt><dd><DateTime d={w.createdAt} /></dd>
          {w.reason && (<><dt className="text-stone-500">السبب</dt><dd>{w.reason}</dd></>)}
        </dl>
      </Section>
      {w.status !== "PENDING" ? (
        <p className="rounded-xl bg-white px-4 py-3">تم البت في هذا الطلب ({w.status === "APPROVED" ? "معتمد" : "مرفوض"}).</p>
      ) : (
        <>
          {p.overdraftNow && (
            <div role="alert" className="mb-4 rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 text-amber-950">
              <p className="flex items-start gap-2 font-bold">
                <Icon name="warning" className="mt-0.5 text-amber-700" />
                <span>الطلب أعلى من الرصيد — المتاح {formatSar(p.currentBalanceHalalas)}، المطلوب {formatSar(w.amountHalalas)}، الفرق {formatSar(p.differenceHalalas)}</span>
              </p>
              <p className="mt-1 text-sm">عند الاعتماد يصبح رصيد الخياط سالبًا ويتسدد من إنتاجه القادم.</p>
              {!p.actorCanApprove && <p className="mt-2 font-bold">الاعتماد بيد المدير</p>}
            </div>
          )}
          <Section>
            <ActionForm action={decideWithdrawalAction} confirm={`اعتماد صرف ${formatSar(w.amountHalalas)} لـ ${p.tailorName} وإصدار سند صرف؟`}>
              <input type="hidden" name="id" value={w.id} />
              <input type="hidden" name="decision" value="approve" />
              {p.actorCanApprove ? (
                <SubmitButton className="w-full">اعتماد وإصدار السند</SubmitButton>
              ) : (
                <button type="submit" disabled className="min-h-12 w-full cursor-not-allowed rounded-xl bg-stone-300 px-5 text-stone-600">اعتماد وإصدار السند</button>
              )}
            </ActionForm>
          </Section>
          <details className="rounded-2xl bg-white p-4">
            <summary className="min-h-11 cursor-pointer font-medium text-red-800">رفض الطلب</summary>
            <ActionForm action={decideWithdrawalAction} className="mt-3">
              <input type="hidden" name="id" value={w.id} />
              <input type="hidden" name="decision" value="reject" />
              <TextArea label="سبب الرفض (يصل للخياط)" name="note" />
              <SubmitButton variant="danger" className="w-full">رفض</SubmitButton>
            </ActionForm>
          </details>
        </>
      )}
    </Page>
  );
}
