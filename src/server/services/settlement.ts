import type { LedgerEntry, LedgerType, Voucher } from "@prisma/client";
import { prisma } from "../db";
import { DomainError } from "../errors";
import { writeAudit } from "../audit";
import { assertCan, type Actor } from "../permissions";
import { notify } from "../notifications/notify";
import { assertIsTailor, getBalance, lastSettlementAt, lockTailor, postEntry } from "./ledger";
import { issueVoucher } from "./vouchers";

export async function getSettlementPreview(actor: Actor, tailorId: string) {
  assertCan(actor, "settlement.perform");
  const since = await lastSettlementAt(tailorId);
  const rows = await prisma.ledgerEntry.groupBy({
    by: ["type"],
    where: { tailorId, createdAt: since ? { gt: since } : undefined },
    _sum: { pieces: true, amountHalalas: true },
  });
  const totals = Object.fromEntries(rows.map((r) => [r.type, { pieces: r._sum.pieces ?? 0, amountHalalas: r._sum.amountHalalas ?? 0 }])) as Partial<
    Record<LedgerType, { pieces: number; amountHalalas: number }>
  >;
  return { netHalalas: (await getBalance(tailorId)).amountHalalas, since, totals };
}

export async function settle(actor: Actor, tailorId: string, note?: string): Promise<{ entry: LedgerEntry; voucher: Voucher }> {
  assertCan(actor, "settlement.perform");
  return prisma.$transaction(async (tx) => {
    await assertIsTailor(tx, tailorId);
    await lockTailor(tx, tailorId);
    const net = (await getBalance(tailorId, tx)).amountHalalas;
    if (net <= 0) throw new DomainError("NOTHING_TO_SETTLE");
    const text = note?.trim() || null;
    const entry = await postEntry(tx, { tailorId, type: "SETTLEMENT", pieces: 0, amountHalalas: -net, note: text ?? "تصفية حساب", createdById: actor.id });
    const voucher = await issueVoucher(tx, {
      type: "SETTLEMENT", tailorId, amountHalalas: net, approvedById: actor.id, ledgerEntryId: entry.id,
      description: `تصفية حساب${text ? ` — ${text}` : ""}`,
    });
    await writeAudit(tx, { actorId: actor.id, action: "settlement.perform", entity: "LedgerEntry", entityId: entry.id, data: { net, voucher: voucher.number } });
    await notify(tx, "settlement.done", { amountHalalas: net, voucherNumber: voucher.number, actorName: actor.name }, { userIds: [tailorId] }, { voucherId: voucher.id });
    return { entry, voucher };
  });
}
