import type { RoleLabel, User } from "@prisma/client";
import { prisma, type Db } from "../db";
import { DomainError, isUniqueViolation } from "../errors";
import { writeAudit } from "../audit";
import { ROLE_TEMPLATES, assertCan, isPermission, type Actor, type Permission } from "../permissions";
import { normalizePhone } from "@/lib/digits";
import { assertPasswordPolicy, hashPassword, verifyPassword } from "../auth/password";

function cleanPermissions(list: string[]): Permission[] {
  if (!list.every(isPermission)) throw new DomainError("VALIDATION", "صلاحية غير معروفة");
  return [...new Set(list)] as Permission[];
}

function cleanPhone(phone: string): string {
  const p = normalizePhone(phone);
  if (!p) throw new DomainError("VALIDATION", "رقم الجوال غير صحيح");
  return p;
}

function cleanName(name: string): string {
  const n = (name ?? "").trim();
  if (!n) throw new DomainError("VALIDATION", "الاسم مطلوب");
  return n;
}

export async function createUser(
  actor: Actor,
  input: { name: string; phone: string; roleLabel: RoleLabel; tempPassword: string; permissions?: Permission[] },
): Promise<User> {
  assertCan(actor, "users.manage");
  assertPasswordPolicy(input.tempPassword);
  const data = {
    name: cleanName(input.name),
    phone: cleanPhone(input.phone),
    roleLabel: input.roleLabel,
    permissions: cleanPermissions(input.permissions ?? ROLE_TEMPLATES[input.roleLabel]),
    passwordHash: await hashPassword(input.tempPassword),
    mustChangePassword: true,
  };
  try {
    return await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({ data });
      await writeAudit(tx, { actorId: actor.id, action: "user.create", entity: "User", entityId: u.id, data: { name: u.name, phone: u.phone, roleLabel: u.roleLabel, permissions: u.permissions } });
      return u;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new DomainError("VALIDATION", "رقم الجوال مسجّل مسبقًا");
    throw e;
  }
}

export async function updateUser(
  actor: Actor,
  userId: string,
  patch: { name?: string; phone?: string; roleLabel?: RoleLabel; permissions?: Permission[]; active?: boolean; whatsappEnabled?: boolean },
): Promise<User> {
  // Users may toggle their own WhatsApp preference; anything else needs users.manage.
  const selfPrefOnly = userId === actor.id && Object.keys(patch).every((k) => k === "whatsappEnabled");
  if (!selfPrefOnly) assertCan(actor, "users.manage");
  const data: Record<string, unknown> = {};
  if (patch.name !== undefined) data.name = cleanName(patch.name);
  if (patch.phone !== undefined) data.phone = cleanPhone(patch.phone);
  if (patch.roleLabel !== undefined) data.roleLabel = patch.roleLabel;
  if (patch.permissions !== undefined) data.permissions = cleanPermissions(patch.permissions);
  if (patch.active !== undefined) data.active = patch.active;
  if (patch.whatsappEnabled !== undefined) data.whatsappEnabled = patch.whatsappEnabled;
  try {
    return await prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({ where: { id: userId } });
      if (!before) throw new DomainError("NOT_FOUND");
      const u = await tx.user.update({ where: { id: userId }, data });
      const admins = await tx.user.count({ where: { active: true, permissions: { has: "users.manage" } } });
      if (admins === 0) throw new DomainError("LAST_ADMIN", "لا يمكن إزالة آخر مدير للنظام");
      if (patch.active === false) await tx.session.deleteMany({ where: { userId } });
      await writeAudit(tx, { actorId: actor.id, action: "user.update", entity: "User", entityId: userId, data: { before: { permissions: before.permissions, active: before.active, roleLabel: before.roleLabel }, patch } });
      return u;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new DomainError("VALIDATION", "رقم الجوال مسجّل مسبقًا");
    throw e;
  }
}

export async function resetPassword(actor: Actor, userId: string, tempPassword: string): Promise<void> {
  assertCan(actor, "users.manage");
  assertPasswordPolicy(tempPassword);
  const passwordHash = await hashPassword(tempPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: true } });
    await tx.session.deleteMany({ where: { userId } });
    await writeAudit(tx, { actorId: actor.id, action: "user.reset_password", entity: "User", entityId: userId });
  });
}

export async function changeOwnPassword(userId: string, current: string, next: string): Promise<void> {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u || !(await verifyPassword(current, u.passwordHash))) throw new DomainError("INVALID_CREDENTIALS");
  assertPasswordPolicy(next);
  const passwordHash = await hashPassword(next);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: false } });
    await writeAudit(tx, { actorId: userId, action: "user.change_password", entity: "User", entityId: userId });
  });
}

export async function listUsers(actor: Actor, filter: { role?: RoleLabel; active?: boolean } = {}): Promise<User[]> {
  assertCan(actor, "users.manage");
  return prisma.user.findMany({ where: { roleLabel: filter.role, active: filter.active }, orderBy: [{ roleLabel: "asc" }, { name: "asc" }] });
}

export async function usersWithPermission(p: Permission, tx: Db = prisma): Promise<User[]> {
  return tx.user.findMany({ where: { active: true, permissions: { has: p } }, orderBy: { name: "asc" } });
}

/** Active users who can submit production (i.e. tailors), for pickers. */
export async function listTailors(tx: Db = prisma): Promise<User[]> {
  return usersWithPermission("production.submit", tx);
}
