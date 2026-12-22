import Link from "next/link";
import { getActor } from "@/server/auth/actor";
import { can } from "@/server/permissions";
import { dailyApprovedPieces, getBalance } from "@/server/services/ledger";
import { threadPrint } from "@/lib/brand/thread-print";
import { listNotifications } from "@/server/notifications/notify";
import { prisma } from "@/server/db";
import { Amount, DateTime, LinkButton, Page, Section } from "@/components/ui";

export default async function Home() {
  const actor = await getActor();
  const isTailor = can(actor, "production.submit");
  const [bal, days, notes, pendingReview, pendingWd] = await Promise.all([
    isTailor ? getBalance(actor.id) : null,
    isTailor ? dailyApprovedPieces(actor.id, 30) : null,
    listNotifications(actor, { take: 5 }),
    can(actor, "production.review") ? prisma.productionEntry.count({ where: { status: "PENDING" } }) : null,
    can(actor, "withdrawal.approve") ? prisma.withdrawalRequest.count({ where: { status: "PENDING" } }) : null,
  ]);
  const print = days && threadPrint(days, { width: 600, height: 150, title: "بصمة إنتاجك في آخر ٣٠ يومًا" });
  return (
    <Page title={`أهلًا ${actor.name}`}>
      {bal && (
        <section className="relative mb-5 overflow-hidden rounded-2xl bg-sahab text-white">
          <div className="relative grid grid-cols-2 gap-2 p-5">
            <div>
              <p className="text-white/70">قطعك المعتمدة</p>
              <p className="text-4xl font-bold"><bdi dir="ltr">{bal.pieces.toLocaleString("en-US")}</bdi></p>
              <p className="text-sm text-white/60">منذ آخر تصفية: {bal.piecesSinceSettlement}</p>
            </div>
            <div>
              <p className="text-white/70">المستحق لك</p>
              <p className={`text-3xl font-bold ${bal.amountHalalas < 0 ? "text-red-300" : ""}`}><Amount halalas={bal.amountHalalas} className={bal.amountHalalas < 0 ? "!text-red-300" : ""} /></p>
              {bal.amountHalalas < 0 && <p className="text-sm text-red-200">رصيد سالب يتسدد من إنتاجك القادم</p>}
            </div>
          </div>
          {print && (
            <figure className="relative">
              {/* Generated from numbers only (see threadPrint), so it is safe to inline. */}
              <div className="thread-print h-24 w-full" dangerouslySetInnerHTML={{ __html: print }} />
              <figcaption className="px-5 pb-3 text-xs text-white/60">بصمة إنتاجك في آخر ٣٠ يومًا: كل خيط يوم عمل، وسماكته بعدد قطعه</figcaption>
            </figure>
          )}
          <div className="stitch relative" aria-hidden />
        </section>
      )}
      {isTailor && (
        <LinkButton href="/production/new" className="mb-5 w-full !min-h-16 text-xl">سجّل إنتاج اليوم</LinkButton>
      )}
      {(pendingReview !== null || pendingWd !== null) && (
        <div className="mb-5 grid grid-cols-2 gap-3">
          {pendingReview !== null && (
            <Link href="/review" className="rounded-2xl bg-white p-4 shadow-[0_1px_0_#e5e1d8]">
              <p className="text-3xl font-bold text-indigo-brand">{pendingReview}</p>
              <p>تسجيل بانتظار المراجعة</p>
            </Link>
          )}
          {pendingWd !== null && (
            <Link href="/withdrawals" className="rounded-2xl bg-white p-4 shadow-[0_1px_0_#e5e1d8]">
              <p className="text-3xl font-bold text-indigo-brand">{pendingWd}</p>
              <p>طلب سحبية معلّق</p>
            </Link>
          )}
        </div>
      )}
      <Section title="آخر الإشعارات" action={<Link href="/notifications" className="text-indigo-brand underline">الكل</Link>}>
        {notes.length === 0 ? (
          <p className="text-stone-500">لا توجد إشعارات بعد.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {notes.map((n) => (
              <li key={n.id} className="py-2">
                <Link href={n.link ?? "/notifications"} className="block">
                  <p className={n.readAt ? "" : "font-bold"}>{n.title}</p>
                  <DateTime d={n.createdAt} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Page>
  );
}
