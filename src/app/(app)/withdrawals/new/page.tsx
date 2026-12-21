import { getActor } from "@/server/auth/actor";
import { can } from "@/server/permissions";
import { prisma } from "@/server/db";
import { getBalance } from "@/server/services/ledger";
import { listTailors } from "@/server/services/users";
import { requestWithdrawalAction } from "@/app/actions/tailor";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Amount, Field, Page, Section, Select, TextArea } from "@/components/ui";

export default async function NewWithdrawal({ searchParams }: { searchParams: Promise<{ tailor?: string; sent?: string; onbehalf?: string }> }) {
  const actor = await getActor();
  const sp = await searchParams;
  const onBehalf = can(actor, "withdrawal.approve") && (!!sp.tailor || !!sp.onbehalf || !can(actor, "withdrawal.request"));
  if (onBehalf) {
    const tailors = await listTailors();
    return (
      <Page title="تسجيل سحبية نيابةً عن خياط" back="/withdrawals">
        <Section>
          <p className="mb-4 text-stone-600">للسحبيات المصروفة نقدًا مباشرة. تمر بنفس قواعد الرصيد والاعتماد والسند.</p>
          <ActionForm action={requestWithdrawalAction} resetOnSuccess>
            <Select label="الخياط" name="tailorId" defaultValue={sp.tailor} required>
              {tailors.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
            <Field label="المبلغ (ريال)" name="amount" inputMode="decimal" required />
            <TextArea label="السبب (اختياري)" name="reason" />
            <SubmitButton className="w-full">إرسال الطلب</SubmitButton>
          </ActionForm>
        </Section>
      </Page>
    );
  }
  const [bal, pending] = await Promise.all([
    getBalance(actor.id),
    prisma.withdrawalRequest.findFirst({ where: { tailorId: actor.id, status: "PENDING" } }),
  ]);
  return (
    <Page title="طلب سحبية" back="/home">
      <Section>
        {sp.sent && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">تم إرسال طلبك، وسيصلك إشعار بالقرار.</p>}
        <p className="mb-1 text-stone-600">رصيدك المتاح</p>
        <p className="mb-4 text-3xl font-bold text-indigo-brand"><Amount halalas={bal.amountHalalas} /></p>
        {pending ? (
          <p className="rounded-xl bg-amber-50 px-3 py-3 text-amber-900">
            لديك طلب سحبية بانتظار الاعتماد بمبلغ <Amount halalas={pending.amountHalalas} />. يمكنك تقديم طلب جديد بعد صدور القرار.
          </p>
        ) : (
          <ActionForm action={requestWithdrawalAction}>
            <Field label="المبلغ (ريال)" name="amount" inputMode="decimal" required />
            <TextArea label="السبب (اختياري)" name="reason" />
            <p className="mb-4 text-sm text-stone-500">إذا كان المبلغ أعلى من رصيدك، يُرفع الطلب للمدير.</p>
            <SubmitButton className="w-full">إرسال الطلب</SubmitButton>
          </ActionForm>
        )}
      </Section>
    </Page>
  );
}
