import Link from "next/link";
import { getActor } from "@/server/auth/actor";
import { ROLE_LABELS } from "@/server/permissions";
import { listUsers } from "@/server/services/users";
import { LinkButton, Page } from "@/components/ui";

export default async function Users() {
  const actor = await getActor();
  const users = await listUsers(actor);
  const order = { MANAGER: 0, SUPERVISOR: 1, TAILOR: 2 } as const;
  users.sort((a, b) => order[a.roleLabel] - order[b.roleLabel] || a.name.localeCompare(b.name, "ar"));
  return (
    <Page title="المستخدمون والصلاحيات" back="/home">
      <LinkButton href="/users/new" className="mb-4 w-full">إضافة مستخدم</LinkButton>
      <ul className="divide-y divide-stone-100 rounded-2xl bg-white">
        {users.map((u) => (
          <li key={u.id}>
            <Link href={`/users/${u.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-indigo-brand/5">
              <span>
                <span className={`block font-medium ${u.active ? "" : "text-stone-400 line-through"}`}>{u.name}</span>
                <bdi dir="ltr" className="text-sm text-stone-500">0{u.phone.slice(3)}</bdi>
              </span>
              <span className="text-sm text-stone-600">{ROLE_LABELS[u.roleLabel]}{u.active ? "" : " — موقوف"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
