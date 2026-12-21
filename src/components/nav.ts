import type { Permission } from "@/server/permissions";

export type NavItem = { href: string; label: string; any?: Permission[] };

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "حسابي",
    items: [
      { href: "/home", label: "الرئيسية" },
      { href: "/production/new", label: "سجّل إنتاج اليوم", any: ["production.submit"] },
      { href: "/production", label: "تسجيلاتي", any: ["production.submit"] },
      { href: "/statement", label: "كشف حسابي", any: ["production.submit"] },
      { href: "/withdrawals/new", label: "طلب سحبية", any: ["withdrawal.request"] },
      { href: "/decisions", label: "القرارات", any: ["production.submit"] },
    ],
  },
  {
    group: "الإشراف",
    items: [
      { href: "/review", label: "مراجعة الإنتاج", any: ["production.review"] },
      { href: "/withdrawals", label: "طلبات السحبيات", any: ["withdrawal.approve"] },
      { href: "/tailors", label: "الخياطون وأرصدتهم", any: ["production.review", "reports.view", "settlement.perform", "withdrawal.approve"] },
      { href: "/deductions/new", label: "تسجيل تالف أو غرامة", any: ["damage.record", "fine.record"] },
      { href: "/items", label: "الأصناف والأسعار", any: ["items.manage"] },
      { href: "/decisions/manage", label: "القرارات الإدارية", any: ["decision.issue"] },
    ],
  },
  {
    group: "الإدارة",
    items: [
      { href: "/dashboard", label: "لوحة المتابعة", any: ["reports.view"] },
      { href: "/reports", label: "التقارير الشهرية", any: ["reports.view"] },
      { href: "/users", label: "المستخدمون والصلاحيات", any: ["users.manage"] },
      { href: "/settings", label: "الإعدادات والواتساب", any: ["settings.manage"] },
      { href: "/audit", label: "سجل العمليات", any: ["users.manage"] },
    ],
  },
];

export function visibleNav(perms: Permission[]) {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.any || i.any.some((p) => perms.includes(p))) })).filter((g) => g.items.length);
}
