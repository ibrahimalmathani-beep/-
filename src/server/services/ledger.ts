import type { LedgerEntry, LedgerType } from "@prisma/client";
import { prisma, type Db } from "../db";
import { DomainError } from "../errors";
import { writeAudit } from "../audit";
import { assertCan, can, type Actor, type Permission } from "../permissions";
import { notify } from "../notifications/notify";
import { riyadhDayKey } from "@/lib/time";

export const LEDGER_LABELS: Record<LedgerType, string> = {
  PRODUCTION: "إنتاج معتمد",
  DAMAGE: "تالف",
  FINE: "غرامة",
  WITHDRAWAL: "سحبية",
  SETTLEMENT: "تصفية",
  REVERSAL: "عكس حركة",
};

export const REVERSE_PERMISSION: Record<Exclude<LedgerType, "REVERSAL">, Permission> = {
  PRODUCTION: "production.review",
  DAMAGE: "damage.record",
  FINE: "fine.record",
  WITHDRAWAL: "withdrawal.approve",
  SETTLEMENT: "settlement.perform",
};

export type PostEntryInput = {
  tailorId: string;
  type: LedgerType;
  pieces: number;
  amountHalalas: number;
  createdById: string;
  itemId?: string | null;
  itemName?: string | null;
  note?: string | null;
  productionEntryId?: string;
  withdrawalId?: string;
  reversalOfId?: string;
};

export async function postEntry(tx: Db, e: PostEntryInput): Promise<LedgerEntry> {
  if (!Number.isInteger(e.pieces) || !Number.isInteger(e.amountHalalas)) throw new DomainError("VALIDATION", "قيم غير صحيحة");
  return tx.ledgerEntry.create({ data: e });
}

/** Time of the latest settlement that has not been reversed, or null. */
export async function lastSettlementAt(tailorId: string, tx: Db = prisma): Promise<Date | null> {
  const s = await tx.ledgerEntry.findFirst({
    where: { tailorId, type: "SETTLEMENT", NOT: { id: { in: await reversedIds(tailorId, tx) } } },
    orderBy: { createdAt: "desc" },
  });
  return s?.createdAt ?? null;
}

async function reversedIds(tailorId: string, tx: Db): Promise<string[]> {
  const rows = await tx.ledgerEntry.findMany({ where: { tailorId, reversalOfId: { not: null } }, select: { reversalOfId: true } });
  return rows.map((r) => r.reversalOfId!) ;
}

export async function getBalance(
  tailorId: string,
  tx: Db = prisma,
): Promise<{ pieces: number; amountHalalas: number; piecesSinceSettlement: number }> {
  const all = await tx.ledgerEntry.aggregate({ where: { tailorId }, _sum: { pieces: true, amountHalalas: true } });
  const since = await lastSettlementAt(tailorId, tx);
  const recent = since
    ? await tx.ledgerEntry.aggregate({ where: { tailorId, createdAt: { gt: since } }, _sum: { pieces: true } })
    : all;
  return {
    pieces: all._sum.pieces ?? 0,
    amountHalalas: all._sum.amountHalalas ?? 0,
    piecesSinceSettlement: recent._sum.pieces ?? 0,
  };
}

/** Staff who act on tailors' money need to see their statements; tailors see only their own. */
const STATEMENT_READERS: Permission[] = ["reports.view", "production.review", "withdrawal.approve", "settlement.perform", "damage.record", "fine.record"];

export function assertCanReadTailor(actor: Actor, tailorId: string): void {
  if (actor.id !== tailorId && !STATEMENT_READERS.some((p) => can(actor, p))) throw new DomainError("FORBIDDEN");
}

export type StatementRow = LedgerEntry & { runningHalalas: number; reversed: boolean };

export async function getStatement(
  actor: Actor,
  tailorId: string,
  opts: { from?: Date; to?: Date; sinceLastSettlement?: boolean } = {},
): Promise<{ entries: StatementRow[]; opening: number; closing: number; from: Date | null }> {
  assertCanReadTailor(actor, tailorId);
  let from = opts.from ?? null;
  if (!from && opts.sinceLastSettlement !== false) {
    const s = await lastSettlementAt(tailorId);
    // include the settlement row itself so the statement shows how it closed
    from = s;
  }
  const opening = from
    ? (await prisma.ledgerEntry.aggregate({ where: { tailorId, createdAt: { lt: from } }, _sum: { amountHalalas: true } }))._sum.amountHalalas ?? 0
    : 0;
  const rows = await prisma.ledgerEntry.findMany({
    where: { tailorId, createdAt: { gte: from ?? undefined, lt: opts.to } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  const reversed = new Set(await reversedIds(tailorId, prisma));
  let running = opening;
  const entries = rows.map((r) => {
    running += r.amountHalalas;
    return { ...r, runningHalalas: running, reversed: reversed.has(r.id) };
  });
  return { entries, opening, closing: running, from };
}

export async function reverseEntry(actor: Actor, entryId: string, reason: string): Promise<LedgerEntry> {
  const why = (reason ?? "").trim();
  if (!why) throw new DomainError("VALIDATION", "سبب الإلغاء مطلوب");
  const orig = await prisma.ledgerEntry.findUnique({ where: { id: entryId } });
  if (!orig) throw new DomainError("NOT_FOUND");
  if (orig.type === "REVERSAL") throw new DomainError("VALIDATION", "لا يمكن عكس حركة عكسية");
  assertCan(actor, REVERSE_PERMISSION[orig.type]);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.ledgerEntry.findUnique({ where: { reversalOfId: entryId } });
    if (existing) throw new DomainError("ALREADY_REVERSED");
    let rev: LedgerEntry;
    try {
      rev = await postEntry(tx, {
        tailorId: orig.tailorId,
        type: "REVERSAL",
        pieces: -orig.pieces,
        amountHalalas: -orig.amountHalalas,
        itemId: orig.itemId,
        itemName: orig.itemName,
        note: why,
        reversalOfId: orig.id,
        createdById: actor.id,
      });
    } catch (e) {
      if ((e as { code?: string }).code === "P2002") throw new DomainError("ALREADY_REVERSED");
      throw e;
    }
    await tx.voucher.updateMany({ where: { ledgerEntryId: orig.id }, data: { cancelled: true } });
    await writeAudit(tx, { actorId: actor.id, action: "ledger.reverse", entity: "LedgerEntry", entityId: orig.id, data: { reason: why, reversalId: rev.id } });
    const bal = await getBalance(orig.tailorId, tx);
    await notify(tx, "ledger.reversed", {
      typeLabel: LEDGER_LABELS[orig.type], amountHalalas: -orig.amountHalalas, pieces: -orig.pieces,
      reason: why, balanceHalalas: bal.amountHalalas, actorName: actor.name,
    }, { userIds: [orig.tailorId] });
    return rev;
  });
}

/** Serialize money-moving operations per tailor for the rest of the transaction. */
export async function lockTailor(tx: Db, tailorId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tailorId}))`;
}

/** Throws VALIDATION unless the user is an active production.submit holder. */
export async function assertIsTailor(tx: Db, tailorId: string): Promise<{ id: string; name: string }> {
  const u = await tx.user.findUnique({ where: { id: tailorId }, select: { id: true, name: true, active: true, permissions: true } });
  if (!u || !u.active || !u.permissions.includes("production.submit")) throw new DomainError("VALIDATION", "المستخدم ليس خياطًا");
  return u;
}

/**
 * Approved pieces per Riyadh day for the last `days` days (oldest first, today last).
 * Feeds the production fingerprint; a production that was later reversed does not count.
 */
export async function dailyApprovedPieces(tailorId: string, days: number, now: Date = new Date()): Promise<number[]> {
  const keys = Array.from({ length: days }, (_, i) => riyadhDayKey(new Date(now.getTime() - (days - 1 - i) * 86_400_000)));
  const since = new Date(now.getTime() - (days + 1) * 86_400_000);
  const rows = await prisma.ledgerEntry.findMany({
    where: { tailorId, type: "PRODUCTION", createdAt: { gte: since } },
    select: { id: true, pieces: true, createdAt: true },
  });
  const reversed = new Set(
    (await prisma.ledgerEntry.findMany({ where: { reversalOfId: { in: rows.map((r) => r.id) } }, select: { reversalOfId: true } })).map((r) => r.reversalOfId),
  );
  const totals = new Map(keys.map((k) => [k, 0]));
  for (const r of rows) {
    const k = riyadhDayKey(r.createdAt);
    if (!reversed.has(r.id) && totals.has(k)) totals.set(k, totals.get(k)! + r.pieces);
  }
  return keys.map((k) => totals.get(k)!);
}
