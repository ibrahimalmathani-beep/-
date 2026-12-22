import type { Permission } from "@/server/permissions";
import type { IconName } from "@/components/Icon";

export type NavItem = { href: string; label: string; icon: IconName; any?: Permission[] };

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "حسابي",
    items: [
      { href: "/home", label: "الرئيسية", icon: "home" },
      { href: "/production/new", label: "سجّل إنتاج اليوم", icon: "needle", any: ["production.submit"] },
      { href: "/production", label: "تسجيلاتي", icon: "list", any: ["production.submit"] },
      { href: "/statement", label: "كشف حسابي", icon: "statement", any: ["production.submit"] },
      { href: "/withdrawals/new", label: "طلب سحبية", icon: "wallet", any: ["withdrawal.request"] },
      { href: "/decisions", label: "القرارات", icon: "megaphone", any: ["production.submit"] },
    ],
  },
  {
    group: "الإشراف",
    items: [
      { href: "/review", label: "مراجعة الإنتاج", icon: "review", any: ["production.review"] },
      { href: "/withdrawals", label: "طلبات السحبيات", icon: "wallet", any: ["withdrawal.approve"] },
      { href: "/tailors", label: "الخياطون وأرصدتهم", icon: "tailors", any: ["production.review", "reports.view", "settlement.perform", "withdrawal.approve"] },
      { href: "/deductions/new", label: "تسجيل تالف أو غرامة", icon: "scissors", any: ["damage.record", "fine.record"] },
      { href: "/items", label: "الأصناف والأسعار", icon: "tag", any: ["items.manage"] },
      { href: "/decisions/manage", label: "القرارات الإدارية", icon: "megaphone", any: ["decision.issue"] },
    ],
  },
  {
    group: "الإدارة",
    items: [
      { href: "/dashboard", label: "لوحة المتابعة", icon: "gauge", any: ["reports.view"] },
      { href: "/reports", label: "التقارير الشهرية", icon: "chart", any: ["reports.view"] },
      { href: "/users", label: "المستخدمون والصلاحيات", icon: "shield", any: ["users.manage"] },
      { href: "/settings", label: "الإعدادات والواتساب", icon: "sliders", any: ["settings.manage"] },
      { href: "/audit", label: "سجل العمليات", icon: "clock", any: ["users.manage"] },
    ],
  },
];

export function visibleNav(perms: Permission[]) {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.any || i.any.some((p) => perms.includes(p))) })).filter((g) => g.items.length);
}
