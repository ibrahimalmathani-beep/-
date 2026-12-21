import type { RoleLabel } from "@prisma/client";
import { DomainError } from "./errors";

export const ALL_PERMISSIONS = [
  "production.submit",
  "production.review",
  "items.manage",
  "damage.record",
  "fine.record",
  "decision.issue",
  "withdrawal.request",
  "withdrawal.approve",
  "withdrawal.approve_overdraft",
  "settlement.perform",
  "vouchers.view_all",
  "reports.view",
  "users.manage",
  "settings.manage",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<Permission, string> = {
  "production.submit": "تسجيل إنتاج يومي",
  "production.review": "مراجعة الإنتاج (قبول/رفض/تعديل)",
  "items.manage": "إدارة الأصناف والأسعار",
  "damage.record": "تسجيل توالف",
  "fine.record": "تسجيل غرامات",
  "decision.issue": "إصدار قرارات إدارية",
  "withdrawal.request": "طلب سحبية",
  "withdrawal.approve": "اعتماد سحبية ضمن الرصيد",
  "withdrawal.approve_overdraft": "اعتماد سحبية تتجاوز الرصيد",
  "settlement.perform": "تصفية حساب خياط",
  "vouchers.view_all": "عرض كل السندات",
  "reports.view": "التقارير ولوحة المتابعة",
  "users.manage": "إدارة المستخدمين والصلاحيات",
  "settings.manage": "الإعدادات وربط الواتساب",
};

export const ROLE_TEMPLATES: Record<RoleLabel, Permission[]> = {
  TAILOR: ["production.submit", "withdrawal.request"],
  SUPERVISOR: ["production.review", "items.manage", "damage.record", "fine.record", "decision.issue", "withdrawal.approve"],
  MANAGER: [...ALL_PERMISSIONS],
};

export const ROLE_LABELS: Record<RoleLabel, string> = { TAILOR: "خياط", SUPERVISOR: "مشرف", MANAGER: "مدير" };

export type Actor = { id: string; name: string; permissions: Permission[] };

export function can(actor: Actor, p: Permission): boolean {
  return actor.permissions.includes(p);
}

export function assertCan(actor: Actor, p: Permission): void {
  if (!can(actor, p)) throw new DomainError("FORBIDDEN", `missing permission ${p}`);
}

export function isPermission(s: string): s is Permission {
  return (ALL_PERMISSIONS as readonly string[]).includes(s);
}
