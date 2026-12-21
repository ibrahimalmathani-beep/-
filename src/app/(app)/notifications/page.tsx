import Link from "next/link";
import { getActor } from "@/server/auth/actor";
import { listNotifications } from "@/server/notifications/notify";
import { markAllReadAction } from "@/app/actions/tailor";
import { DateTime, Empty, Page } from "@/components/ui";

export default async function Notifications() {
  const actor = await getActor();
  const list = await listNotifications(actor);
  return (
    <Page title="الإشعارات" back="/home">
      {list.some((n) => !n.readAt) && (
        <form action={markAllReadAction} className="mb-3">
          <button className="text-indigo-brand underline">تحديد الكل كمقروء</button>
        </form>
      )}
      {list.length === 0 ? <Empty>لا توجد إشعارات.</Empty> : (
        <ul className="space-y-2">
          {list.map((n) => (
            <li key={n.id} className={`rounded-2xl bg-white p-4 ${n.readAt ? "" : "border-r-4 border-thread"}`}>
              <Link href={n.link ?? "#"} className="block">
                <p className="font-bold">{n.title}</p>
                <p className="whitespace-pre-line text-stone-700">{n.body}</p>
                <DateTime d={n.createdAt} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
