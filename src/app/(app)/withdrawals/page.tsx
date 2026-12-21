import Link from "next/link";
import { getActor } from "@/server/auth/actor";
import { assertCan } from "@/server/permissions";
import { listWithdrawals } from "@/server/services/withdrawals";
import { Amount, DateTime, Empty, LinkButton, Page, Section } from "@/components/ui";

const STATUS = { PENDING: "بانتظار الاعتماد", APPROVED: "معتمد", REJECTED: "مرفوض" } as const;

export default async function Withdrawals({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const actor = await getActor();
  assertCan(actor, "withdrawal.approve");
  const sp = await searchParams;
  const [pending, all] = await Promise.all([listWithdrawals(actor, { status: "PENDING" }), listWithdrawals(actor)]);
  const decided = all.filter((w) => w.status !== "PENDING").sort((a, b) => +(b.decidedAt ?? b.createdAt) - +(a.decidedAt ?? a.createdAt)).slice(0, 30);
  return (
    <Page title="طلبات السحبيات" back="/home">
      {sp.done && (
        <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">
          {sp.done === "approve" ? "اعتُمد الطلب وصدر السند." : "رُفض الطلب ووصل الإشعار للخياط."}
        </p>
      )}
      <div className="mb-4"><LinkButton href="/withdrawals/new?onbehalf=1" variant="ghost" className="w-full">تسجيل سحبية نقدية نيابةً عن خياط</LinkButton></div>
      <Section title="بانتظار الاعتماد">
        {pending.length === 0 ? <Empty>لا توجد طلبات معلّقة.</Empty> : (
          <ul className="divide-y divide-stone-100">
            {pending.map((w) => (
              <li key={w.id}>
                <Link href={`/withdrawals/${w.id}`} className="flex min-h-14 items-center justify-between gap-3 py-3">
                  <span>
                    <span className="block font-medium">{w.tailorName}</span>
                    <DateTime d={w.createdAt} />
                  </span>
                  <span className="text-left">
                    <span className="block text-lg font-bold"><Amount halalas={w.amountHalalas} /></span>
                    {w.overdraftAtRequest && <span className="block text-sm text-amber-700">أعلى من الرصيد</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
      {decided.length > 0 && (
        <Section title="آخر القرارات">
          <ul className="divide-y divide-stone-100">
            {decided.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-3 py-2">
                <span>{w.tailorName} <span className="text-sm text-stone-500">— {STATUS[w.status]}</span></span>
                <Amount halalas={w.amountHalalas} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Page>
  );
}
