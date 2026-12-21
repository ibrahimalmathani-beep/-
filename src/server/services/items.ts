import type { Item } from "@prisma/client";
import { prisma } from "../db";
import { DomainError, isUniqueViolation } from "../errors";
import { writeAudit } from "../audit";
import { assertCan, type Actor } from "../permissions";

export async function listItems(opts: { includeInactive?: boolean } = {}): Promise<Item[]> {
  return prisma.item.findMany({ where: opts.includeInactive ? {} : { active: true }, orderBy: { name: "asc" } });
}

function validate(name: string | undefined, price: number | undefined) {
  if (name !== undefined && !name.trim()) throw new DomainError("VALIDATION", "اسم الصنف مطلوب");
  if (price !== undefined && (!Number.isInteger(price) || price <= 0)) throw new DomainError("VALIDATION", "سعر القطعة يجب أن يكون أكبر من صفر");
}

export async function createItem(actor: Actor, input: { name: string; priceHalalas: number }): Promise<Item> {
  assertCan(actor, "items.manage");
  validate(input.name ?? "", input.priceHalalas);
  try {
    return await prisma.$transaction(async (tx) => {
      const i = await tx.item.create({ data: { name: input.name.trim(), priceHalalas: input.priceHalalas } });
      await writeAudit(tx, { actorId: actor.id, action: "item.create", entity: "Item", entityId: i.id, data: input });
      return i;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new DomainError("VALIDATION", "الصنف موجود مسبقًا");
    throw e;
  }
}

export async function updateItem(actor: Actor, id: string, patch: { name?: string; priceHalalas?: number; active?: boolean }): Promise<Item> {
  assertCan(actor, "items.manage");
  validate(patch.name, patch.priceHalalas);
  try {
    return await prisma.$transaction(async (tx) => {
      const before = await tx.item.findUnique({ where: { id } });
      if (!before) throw new DomainError("NOT_FOUND");
      const i = await tx.item.update({ where: { id }, data: { ...patch, name: patch.name?.trim() } });
      await writeAudit(tx, { actorId: actor.id, action: "item.update", entity: "Item", entityId: id, data: { before, patch } });
      return i;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new DomainError("VALIDATION", "الصنف موجود مسبقًا");
    throw e;
  }
}
