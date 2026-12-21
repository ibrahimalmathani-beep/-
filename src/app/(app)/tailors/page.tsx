import Link from "next/link";
import { getActor } from "@/server/auth/actor";
import { listTailorBalances } from "@/server/services/reports";
import { Amount, Empty, Page } from "@/components/ui";

export default async function Tailors() {
  const actor = await getActor();
  const rows = await listTailorBalances(actor);
  return (
    <Page title="الخياطون وأرصدتهم" back="/home">
      {rows.length === 0 ? (
        <Empty>لا يوجد خياطون بعد. يضيفهم المدير من صفحة المستخدمين.</Empty>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-2xl bg-white">
          {rows.map((t) => (
            <li key={t.id}>
              <Link href={`/tailors/${t.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-indigo-brand/5">
                <span className="font-medium">{t.name}</span>
                <span className="text-left">
                  <span className="block font-bold"><Amount halalas={t.amountHalalas} /></span>
                  <span className="block text-sm text-stone-500"><bdi dir="ltr">{t.pieces}</bdi> قطعة</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
