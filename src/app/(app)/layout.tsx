import Link from "next/link";
import { getActor } from "@/server/auth/actor";
import { unreadCount } from "@/server/notifications/notify";
import { visibleNav } from "@/components/nav";
import { logoutAction } from "@/app/actions/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const actor = await getActor();
  const unread = await unreadCount(actor);
  const nav = visibleNav(actor.permissions);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 bg-indigo-brand text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2">
          <details className="group relative">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-2 hover:bg-white/10" aria-label="القائمة">
              <span aria-hidden className="text-2xl leading-none">☰</span>
              <span className="hidden sm:inline">القائمة</span>
            </summary>
            <nav className="absolute right-0 top-12 max-h-[calc(100dvh-4.5rem)] w-72 overflow-y-auto overscroll-contain rounded-2xl bg-white p-3 text-ink shadow-2xl">
              {nav.map((g) => (
                <div key={g.group} className="mb-2">
                  <p className="px-2 pb-1 text-sm text-stone-500">{g.group}</p>
                  {g.items.map((i) => (
                    <Link key={i.href} href={i.href} className="block rounded-lg px-2 py-2.5 hover:bg-cream">{i.label}</Link>
                  ))}
                </div>
              ))}
              <div className="mt-2 border-t border-stone-200 pt-2">
                <Link href="/profile" className="block rounded-lg px-2 py-2.5 hover:bg-cream">حسابي والإعدادات الشخصية</Link>
                <form action={logoutAction}>
                  <button className="w-full rounded-lg px-2 py-2.5 text-right text-red-700 hover:bg-red-50">تسجيل الخروج</button>
                </form>
              </div>
            </nav>
          </details>
          <Link href="/home" aria-label="الرئيسية">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/sahab-logo-reverse.svg" alt="سحاب" className="h-9 w-auto" />
          </Link>
          <Link href="/notifications" className="relative flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-white/10" aria-label={`الإشعارات${unread ? ` (${unread} جديد)` : ""}`}>
            <span aria-hidden className="text-xl">🔔</span>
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
