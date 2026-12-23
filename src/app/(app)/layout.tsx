import Link from "next/link";
import { getActor } from "@/server/auth/actor";
import { unreadCount } from "@/server/notifications/notify";
import { visibleNav } from "@/components/nav";
import { logoutAction } from "@/app/actions/auth";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const actor = await getActor();
  const unread = await unreadCount(actor);
  const nav = visibleNav(actor.permissions);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 bg-sahab text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2">
          <details className="group relative">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-2 hover:bg-white/10" aria-label="القائمة">
              <Icon name="menu" size={26} />
              <span className="hidden sm:inline">القائمة</span>
            </summary>
            <nav className="absolute right-0 top-12 max-h-[calc(100dvh-4.5rem)] w-72 overflow-y-auto overscroll-contain rounded-2xl bg-white p-3 text-ink shadow-2xl">
              {nav.map((g) => (
                <div key={g.group} className="mb-2">
                  <p className="px-2 pb-1 text-sm text-stone-500">{g.group}</p>
                  {g.items.map((i) => (
                    <Link key={i.href} href={i.href} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-cream">
                      <Icon name={i.icon} className="text-indigo-400" />
                      {i.label}
                    </Link>
                  ))}
                </div>
              ))}
              <div className="mt-2 border-t border-stone-200 pt-2">
                <Link href="/profile" className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-cream"><Icon name="user" className="text-indigo-400" />حسابي والإعدادات الشخصية</Link>
                <form action={logoutAction}>
                  <button className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-right text-red-700 hover:bg-red-50"><Icon name="logout" />تسجيل الخروج</button>
                </form>
              </div>
            </nav>
          </details>
          <Link href="/home" aria-label="الرئيسية">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/sahab-logo-compact-reverse.svg" alt="سحاب" className="h-10 w-auto" />
          </Link>
          <Link href="/notifications" className="relative flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-white/10" aria-label={`الإشعارات${unread ? ` (${unread} جديد)` : ""}`}>
            <Icon name="bell" size={24} />
            {unread > 0 && (
              <span className="absolute -left-0.5 top-0.5 min-w-5 rounded-full bg-thread px-1 text-center text-xs font-bold leading-5 text-white">{unread > 99 ? "99+" : unread}</span>
            )}
          </Link>
        </div>
        <div className="stitch opacity-90" aria-hidden />
      </header>
      {children}
    </div>
  );
}
