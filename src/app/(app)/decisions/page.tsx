import { getActor } from "@/server/auth/actor";
import { listMyDecisions, markDecisionRead } from "@/server/services/decisions";
import { DateTime, Empty, Page } from "@/components/ui";

export default async function MyDecisions() {
  const actor = await getActor();
  const list = await listMyDecisions(actor);
  // Opening this page counts as reading the decisions shown on it.
  await Promise.all(list.filter((d) => !d.readAt).map((d) => markDecisionRead(actor, d.id)));
  return (
    <Page title="القرارات الإدارية" back="/home">
      {list.length === 0 ? <Empty>لا توجد قرارات حاليًا.</Empty> : (
        <ul className="space-y-3">
          {list.map((d) => (
            <li key={d.id} className={`rounded-2xl bg-white p-4 ${d.readAt ? "" : "ring-2 ring-thread"}`}>
              <div className="mb-1 flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-indigo-brand">{d.title}</h2>
                {!d.readAt && <span className="rounded-full bg-thread px-2 text-sm text-white">جديد</span>}
              </div>
              <p className="whitespace-pre-line">{d.body}</p>
              <DateTime d={d.createdAt} />
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
