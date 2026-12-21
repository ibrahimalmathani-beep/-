import { getActor } from "@/server/auth/actor";
import { listMyProduction } from "@/server/services/production";
import { cancelProductionAction } from "@/app/actions/tailor";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Amount, DateTime, Empty, LinkButton, Page, StitchStatus } from "@/components/ui";

export default async function MyProduction({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const actor = await getActor();
  const sp = await searchParams;
  const entries = await listMyProduction(actor);
  return (
    <Page title="تسجيلاتي" back="/home">
      {sp.sent && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">وصل تسجيلك للمشرف، وسيصلك إشعار بعد المراجعة.</p>}
      {entries.length === 0 ? (
        <Empty action={<LinkButton href="/production/new">سجّل إنتاج اليوم</LinkButton>}>لم تسجّل أي إنتاج بعد.</Empty>
      ) : (
        <ul className="space-y-3">
          {entries.map((e) => (
            <li key={e.id} className="rounded-2xl bg-white p-4 shadow-[0_1px_0_#e5e1d8]">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-medium">إنتاج يوم <bdi dir="ltr">{e.dayKey}</bdi></p>
                <StitchStatus status={e.status} />
              </div>
              <ul className="mb-2">
                {e.lines.map((l) => (
                  <li key={l.id}>
                    {l.qtyApproved !== null && l.qtyApproved !== l.qtySubmitted ? (
                      <span>{l.itemName} × <s className="text-stone-400">{l.qtySubmitted}</s> {l.qtyApproved}</span>
                    ) : (
                      <span>{l.itemName} × {l.qtyApproved ?? l.qtySubmitted}</span>
                    )}
                    {l.unitPriceHalalas !== null && l.qtyApproved ? (
                      <span className="text-stone-500"> — <Amount halalas={l.unitPriceHalalas} /> للقطعة</span>
                    ) : null}
                  </li>
                ))}
              </ul>
              {e.reviewNote && <p className="text-sm text-stone-600">ملاحظة المشرف: {e.reviewNote}</p>}
              <div className="flex items-center justify-between">
                <DateTime d={e.createdAt} />
                {e.status === "PENDING" && (
                  <ActionForm action={cancelProductionAction} confirm="إلغاء هذا التسجيل؟">
                    <input type="hidden" name="id" value={e.id} />
                    <SubmitButton variant="ghost" className="!min-h-10 text-sm">إلغاء التسجيل</SubmitButton>
                  </ActionForm>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
