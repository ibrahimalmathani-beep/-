import Link from "next/link";
import { getActor } from "@/server/auth/actor";
import { getDashboard } from "@/server/services/reports";
import { Amount, Page, Section } from "@/components/ui";

function Stat({ label, children, href }: { label: string; children: React.ReactNode; href?: string }) {
  const body = (
    <>
      <p className="text-3xl font-bold text-indigo-brand">{children}</p>
      <p className="text-stone-600">{label}</p>
    </>
  );
  const cls = "block rounded-2xl bg-white p-4 shadow-[0_1px_0_#e5e1d8]";
  return href ? <Link href={href} className={`${cls} hover:ring-2 hover:ring-indigo-brand/20`}>{body}</Link> : <div className={cls}>{body}</div>;
}

export default async function Dashboard() {
  const actor = await getActor();
  const d = await getDashboard(actor);
  return (
    <Page title="لوحة المتابعة" back="/home" wide>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="قطعة معتمدة اليوم"><bdi dir="ltr">{d.todayApprovedPieces.toLocaleString("en-US")}</bdi></Stat>
        <Stat label="قطعة معتمدة هذا الشهر"><bdi dir="ltr">{d.monthApprovedPieces.toLocaleString("en-US")}</bdi></Stat>
        <Stat label="تسجيل بانتظار المراجعة" href="/review">{d.pendingProduction}</Stat>
        <Stat label="طلب سحبية معلّق" href="/withdrawals">{d.pendingWithdrawals}</Stat>
      </div>
      <Section title="إجمالي المستحق للخياطين">
        <p className="text-3xl font-bold"><Amount halalas={d.totalPositiveDueHalalas} /></p>
        <p className="mt-1 text-sm text-stone-500">مجموع الأرصدة الموجبة. <Link href="/tailors" className="text-indigo-brand underline">تفاصيل كل خياط</Link></p>
      </Section>
      <Section title="أرصدة سالبة (سلف)">
        {d.negativeBalances.length === 0 ? (
          <p className="text-stone-500">لا يوجد خياط برصيد سالب.</p>
        ) : (
          <ul data-testid="negative-balances" className="divide-y divide-stone-100">
            {d.negativeBalances.map((n) => (
              <li key={n.tailorId}>
                <Link href={`/tailors/${n.tailorId}`} className="flex min-h-12 items-center justify-between py-2">
                  <span>{n.name}</span>
                  <Amount halalas={n.amountHalalas} className="font-bold" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Page>
  );
}
