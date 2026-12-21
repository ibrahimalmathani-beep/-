import type { LedgerEntry, Voucher } from "@prisma/client";
import { prisma } from "../db";
import { DomainError } from "../errors";
import { writeAudit } from "../audit";
import { assertCan, type Actor } from "../permissions";
import { notify } from "../notifications/notify";
import { assertIsTailor, lockTailor, postEntry } from "./ledger";
import { issueVoucher } from "./vouchers";
import { parseQuantity } from "@/lib/money";

type Result = { entry: LedgerEntry; voucher: Voucher };

export async function recordDamage(
  actor: Actor,
  input: { tailorId: string; itemId: string; qty: string | number; unitPriceHalalas?: number; note?: string },
): Promise<Result> {
  assertCan(actor, "damage.record");
  const qty = parseQuantity(input.qty);
  if (!qty) throw new DomainError("VALIDATION", "عدد القطع التالفة غير صحيح");
  const item = await prisma.item.findUnique({ where: { id: input.itemId } });
  if (!item) throw new DomainError("VALIDATION", "الصنف غير موجود");
  const price = input.unitPriceHalalas ?? item.priceHalalas;
  if (!Number.isInteger(price) || price <= 0) throw new DomainError("VALIDATION", "سعر القطعة غير صحيح");
  const note = input.note?.trim() || null;
  const amount = qty * price;
  return prisma.$transaction(async (tx) => {
    await assertIsTailor(tx, input.tailorId);
    await lockTailor(tx, input.tailorId);
    const entry = await postEntry(tx, {
      tailorId: input.tailorId, type: "DAMAGE", pieces: -qty, amountHalalas: -amount,
      itemId: item.id, itemName: item.name, note, createdById: actor.id,
    });
    const voucher = await issueVoucher(tx, {
      type: "DEDUCTION", tailorId: input.tailorId, amountHalalas: amount, approvedById: actor.id, ledgerEntryId: entry.id,
      description: `تالف: ${item.name} × ${qty}${note ? ` — ${note}` : ""}`,
    });
    await writeAudit(tx, { actorId: actor.id, action: "damage.record", entity: "LedgerEntry", entityId: entry.id, data: { qty, price, voucher: voucher.number } });
    await notify(tx, "damage.recorded", {
      itemName: item.name, qty, amountHalalas: amount, note, voucherNumber: voucher.number,
      balanceHalalas: voucher.balanceAfterHalalas, actorName: actor.name,
    }, { userIds: [input.tailorId] }, { voucherId: voucher.id });
    return { entry, voucher };
  });
}

export async function recordFine(actor: Actor, input: { tailorId: string; amountHalalas: number; reason: string }): Promise<Result> {
  assertCan(actor, "fine.record");
  const reason = (input.reason ?? "").trim();
  if (!reason) throw new DomainError("VALIDATION", "سبب الغرامة مطلوب");
  if (!Number.isInteger(input.amountHalalas) || input.amountHalalas <= 0) throw new DomainError("VALIDATION", "مبلغ الغرامة غير صحيح");
  return prisma.$transaction(async (tx) => {
    await assertIsTailor(tx, input.tailorId);
    await lockTailor(tx, input.tailorId);
    const entry = await postEntry(tx, { tailorId: input.tailorId, type: "FINE", pieces: 0, amountHalalas: -input.amountHalalas, note: reason, createdById: actor.id });
    const voucher = await issueVoucher(tx, {
      type: "DEDUCTION", tailorId: input.tailorId, amountHalalas: input.amountHalalas, approvedById: actor.id, ledgerEntryId: entry.id,
      description: `غرامة: ${reason}`,
    });
    await writeAudit(tx, { actorId: actor.id, action: "fine.record", entity: "LedgerEntry", entityId: entry.id, data: { amount: input.amountHalalas, reason, voucher: voucher.number } });
    await notify(tx, "fine.recorded", {
      amountHalalas: input.amountHalalas, reason, voucherNumber: voucher.number,
      balanceHalalas: voucher.balanceAfterHalalas, actorName: actor.name,
    }, { userIds: [input.tailorId] }, { voucherId: voucher.id });
    return { entry, voucher };
  });
}

