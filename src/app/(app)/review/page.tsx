import Link from "next/link";
import { getActor } from "@/server/auth/actor";
import { assertCan } from "@/server/permissions";
import { listPendingProduction } from "@/server/services/production";
import { DateTime, Empty, Page } from "@/components/ui";

export default async function ReviewList({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const actor = await getActor();
  assertCan(actor, "production.review");
  const sp = await searchParams;
  const entries = await listPendingProduction(actor);
  return (
    <Page title="مراجعة الإنتاج" back="/home">
      {sp.done && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">تم حفظ المراجعة ووصل الإشعار للخياط.</p>}
      {entries.length === 0 ? (
        <Empty>لا يوجد تسجيلات بانتظار المراجعة.</Empty>
      ) : (
        <ul className="space-y-3">
          {entries.map((e) => (
            <li key={e.id}>
              <Link href={`/review/${e.id}`} className="block rounded-2xl bg-white p-4 shadow-[0_1px_0_#e5e1d8] hover:ring-2 hover:ring-indigo-brand/20">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-lg font-bold text-indigo-brand">{e.tailor?.name}</p>
                  <bdi dir="ltr" className="text-stone-500">{e.dayKey}</bdi>
                </div>
                <p className="mt-1">{e.lines.map((l) => `${l.itemName} × ${l.qtySubmitted}`).join("، ")}</p>
                <p className="mt-1 text-sm text-stone-500">أُرسل <DateTime d={e.createdAt} /></p>
                <div className="stitch mt-3" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
