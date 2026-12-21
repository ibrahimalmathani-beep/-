import type { ProductionEntry, ProductionLine } from "@prisma/client";
import { prisma } from "../db";
import { DomainError } from "../errors";
import { writeAudit } from "../audit";
import { assertCan, can, type Actor } from "../permissions";
import { notify } from "../notifications/notify";
import { getBalance, postEntry } from "./ledger";
import { isWithinLastDays, riyadhToday } from "@/lib/time";
import { parseQuantity } from "@/lib/money";

export const BACKDATE_DAYS = 3;

export type SubmitLine = { itemId?: string; itemName?: string; qty: string | number };

export async function submitProduction(
  actor: Actor,
  input: { dayKey?: string; note?: string; lines: SubmitLine[] },
): Promise<ProductionEntry> {
  assertCan(actor, "production.submit");
  const dayKey = input.dayKey || riyadhToday();
  if (!isWithinLastDays(dayKey, BACKDATE_DAYS)) throw new DomainError("DATE_OUT_OF_RANGE");
  if (!input.lines?.length) throw new DomainError("VALIDATION", "أضف صنفًا واحدًا على الأقل");
  const itemIds = input.lines.map((l) => l.itemId).filter(Boolean) as string[];
  const items = await prisma.item.findMany({ where: { id: { in: itemIds }, active: true } });
  const lines = input.lines.map((l) => {
    const qty = parseQuantity(l.qty);
    if (!qty) throw new DomainError("VALIDATION", "العدد يجب أن يكون رقمًا صحيحًا أكبر من صفر");
    if (l.itemId) {
      const it = items.find((i) => i.id === l.itemId);
      if (!it) throw new DomainError("VALIDATION", "الصنف غير موجود");
      return { itemId: it.id, itemName: it.name, qtySubmitted: qty };
    }
    const name = (l.itemName ?? "").trim();
    if (!name) throw new DomainError("VALIDATION", "اكتب اسم الصنف");
    return { itemId: null, itemName: name, qtySubmitted: qty };
  });
  const note = input.note?.trim() || null;
  return prisma.$transaction(async (tx) => {
    const e = await tx.productionEntry.create({ data: { tailorId: actor.id, dayKey, note, lines: { create: lines } } });
    await writeAudit(tx, { actorId: actor.id, action: "production.submit", entity: "ProductionEntry", entityId: e.id, data: { dayKey, lines } });
    await notify(tx, "production.submitted", {
      tailorName: actor.name, dayKey, entryId: e.id, lines: lines.map((l) => ({ itemName: l.itemName, qty: l.qtySubmitted })),
    }, { permission: "production.review", excludeUserIds: [actor.id] });
    return e;
  });
}

export async function cancelProduction(actor: Actor, entryId: string): Promise<ProductionEntry> {
  const e = await prisma.productionEntry.findUnique({ where: { id: entryId } });
  if (!e) throw new DomainError("NOT_FOUND");
  if (e.tailorId !== actor.id) throw new DomainError("FORBIDDEN");
  return prisma.$transaction(async (tx) => {
    const r = await tx.productionEntry.updateMany({ where: { id: entryId, status: "PENDING" }, data: { status: "CANCELLED" } });
    if (r.count === 0) throw new DomainError("VALIDATION", "لا يمكن إلغاء تسجيل تمت مراجعته");
    await writeAudit(tx, { actorId: actor.id, action: "production.cancel", entity: "ProductionEntry", entityId: entryId });
    return tx.productionEntry.findUniqueOrThrow({ where: { id: entryId } });
  });
}

export type ReviewDecision =
  | { action: "approve"; lines: { lineId: string; qtyApproved: number; unitPriceHalalas: number; addToCatalog?: boolean }[]; reason?: string }
  | { action: "reject"; reason: string };

export async function reviewProduction(actor: Actor, entryId: string, decision: ReviewDecision): Promise<ProductionEntry> {
  assertCan(actor, "production.review");
  const entry = await prisma.productionEntry.findUnique({ where: { id: entryId }, include: { lines: true } });
  if (!entry) throw new DomainError("NOT_FOUND");
  if (entry.tailorId === actor.id) throw new DomainError("FORBIDDEN", "لا يمكنك مراجعة إنتاجك بنفسك");
  if (entry.status !== "PENDING") throw new DomainError("ALREADY_REVIEWED");
  const reason = decision.reason?.trim() || "";

  if (decision.action === "reject") {
    if (!reason) throw new DomainError("VALIDATION", "سبب الرفض مطلوب");
    return prisma.$transaction(async (tx) => {
      await claim(tx, entryId, { status: "REJECTED", reviewerId: actor.id, reviewNote: reason });
      await writeAudit(tx, { actorId: actor.id, action: "production.reject", entity: "ProductionEntry", entityId: entryId, data: { reason } });
      await notify(tx, "production.rejected", { dayKey: entry.dayKey, reason, actorName: actor.name }, { userIds: [entry.tailorId] });
      return tx.productionEntry.findUniqueOrThrow({ where: { id: entryId } });
    });
  }

  const byId = new Map(decision.lines.map((l) => [l.lineId, l]));
  if (byId.size !== entry.lines.length || !entry.lines.every((l) => byId.has(l.id))) {
    throw new DomainError("VALIDATION", "يجب مراجعة كل أسطر التسجيل");
  }
  for (const d of decision.lines) {
    if (!Number.isInteger(d.qtyApproved) || d.qtyApproved < 0) throw new DomainError("VALIDATION", "العدد المعتمد غير صحيح");
    if (!Number.isInteger(d.unitPriceHalalas) || d.unitPriceHalalas <= 0) throw new DomainError("VALIDATION", "حدد سعر القطعة");
  }
  const adjusted = entry.lines.some((l) => byId.get(l.id)!.qtyApproved !== l.qtySubmitted);
  if (adjusted && !reason) throw new DomainError("VALIDATION", "اكتب سبب تعديل الكميات");

  return prisma.$transaction(async (tx) => {
    await claim(tx, entryId, { status: adjusted ? "ADJUSTED" : "APPROVED", reviewerId: actor.id, reviewNote: reason || null });
    let total = 0;
    const summary: { itemName: string; qty: number; unitPriceHalalas: number; before: number; after: number }[] = [];
    for (const line of entry.lines as ProductionLine[]) {
      const d = byId.get(line.id)!;
      let itemId = line.itemId;
      if (!itemId && d.addToCatalog) {
        const existing = await tx.item.findUnique({ where: { name: line.itemName } });
        itemId = existing?.id ?? (await tx.item.create({ data: { name: line.itemName, priceHalalas: d.unitPriceHalalas } })).id;
      }
      await tx.productionLine.update({ where: { id: line.id }, data: { qtyApproved: d.qtyApproved, unitPriceHalalas: d.unitPriceHalalas, itemId } });
      if (d.qtyApproved > 0) {
        const amount = d.qtyApproved * d.unitPriceHalalas;
        total += amount;
        await postEntry(tx, {
          tailorId: entry.tailorId, type: "PRODUCTION", pieces: d.qtyApproved, amountHalalas: amount,
          itemId, itemName: line.itemName, productionEntryId: entry.id, createdById: actor.id,
          note: `إنتاج يوم ${entry.dayKey}`,
        });
      }
      summary.push({ itemName: line.itemName, qty: d.qtyApproved, unitPriceHalalas: d.unitPriceHalalas, before: line.qtySubmitted, after: d.qtyApproved });
    }
    await writeAudit(tx, { actorId: actor.id, action: adjusted ? "production.adjust" : "production.approve", entity: "ProductionEntry", entityId: entryId, data: { lines: summary, reason } });
    const bal = await getBalance(entry.tailorId, tx);
    await notify(tx, adjusted ? "production.adjusted" : "production.approved", {
      dayKey: entry.dayKey, lines: summary, reason, totalHalalas: total, balanceHalalas: bal.amountHalalas, actorName: actor.name,
    }, { userIds: [entry.tailorId] });
    return tx.productionEntry.findUniqueOrThrow({ where: { id: entryId } });
  });
}

async function claim(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  entryId: string,
  data: { status: "APPROVED" | "ADJUSTED" | "REJECTED"; reviewerId: string; reviewNote: string | null },
) {
  const r = await tx.productionEntry.updateMany({ where: { id: entryId, status: "PENDING" }, data: { ...data, reviewedAt: new Date() } });
  if (r.count === 0) throw new DomainError("ALREADY_REVIEWED");
}

export type EntryWithLines = ProductionEntry & { lines: ProductionLine[]; tailor?: { name: string } };

export async function listPendingProduction(actor: Actor): Promise<EntryWithLines[]> {
  assertCan(actor, "production.review");
  const rows = await prisma.productionEntry.findMany({ where: { status: "PENDING", tailorId: { not: actor.id } }, include: { lines: true }, orderBy: { createdAt: "asc" } });
  return withTailorNames(rows);
}

export async function getProductionEntry(actor: Actor, id: string): Promise<EntryWithLines> {
  const e = await prisma.productionEntry.findUnique({ where: { id }, include: { lines: true } });
  if (!e) throw new DomainError("NOT_FOUND");
  if (e.tailorId !== actor.id && !can(actor, "production.review") && !can(actor, "reports.view")) throw new DomainError("FORBIDDEN");
  return (await withTailorNames([e]))[0];
}

export async function listMyProduction(actor: Actor, opts: { take?: number } = {}): Promise<EntryWithLines[]> {
  return prisma.productionEntry.findMany({ where: { tailorId: actor.id }, include: { lines: true }, orderBy: { createdAt: "desc" }, take: opts.take ?? 50 });
}

async function withTailorNames<T extends ProductionEntry>(rows: T[]): Promise<(T & { tailor: { name: string } })[]> {
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.tailorId))] } }, select: { id: true, name: true } });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return rows.map((r) => ({ ...r, tailor: { name: names.get(r.tailorId) ?? "" } }));
}
