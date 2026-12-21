import type { Voucher, WithdrawalRequest, WithdrawalStatus } from "@prisma/client";
import { prisma } from "../db";
import { DomainError, isUniqueViolation } from "../errors";
import { writeAudit } from "../audit";
import { assertCan, can, type Actor } from "../permissions";
import { notify } from "../notifications/notify";
import { assertIsTailor, getBalance, lockTailor, postEntry } from "./ledger";
import { issueVoucher } from "./vouchers";
import { parseSar } from "@/lib/money";

export async function requestWithdrawal(
  actor: Actor,
  input: { amount: string; reason?: string; tailorId?: string },
): Promise<WithdrawalRequest> {
  const onBehalf = !!input.tailorId && input.tailorId !== actor.id;
  if (onBehalf) assertCan(actor, "withdrawal.approve");
  else assertCan(actor, "withdrawal.request");
  const tailorId = input.tailorId ?? actor.id;
  const amount = parseSar(input.amount ?? "");
  if (!amount || amount <= 0) throw new DomainError("VALIDATION", "المبلغ غير صحيح");
  const reason = input.reason?.trim() || null;
  try {
    return await prisma.$transaction(async (tx) => {
      const tailor = await assertIsTailor(tx, tailorId);
      const available = (await getBalance(tailorId, tx)).amountHalalas;
      const overdraft = amount > available;
      const w = await tx.withdrawalRequest.create({
        data: { tailorId, amountHalalas: amount, reason, availableAtRequestHalalas: available, overdraftAtRequest: overdraft, onBehalfById: onBehalf ? actor.id : null },
      });
      await writeAudit(tx, { actorId: actor.id, action: "withdrawal.request", entity: "WithdrawalRequest", entityId: w.id, data: { amount, available, overdraft, onBehalf } });
      const data = { id: w.id, tailorName: tailor.name, amountHalalas: amount, availableHalalas: available, differenceHalalas: amount - available, reason };
      if (overdraft) {
        const holders = await tx.user.findMany({
          where: { active: true, OR: [{ permissions: { has: "withdrawal.approve" } }, { permissions: { has: "withdrawal.approve_overdraft" } }] },
          select: { id: true },
        });
        await notify(tx, "withdrawal.overdraft_requested", data, { userIds: holders.map((h) => h.id), excludeUserIds: [tailorId] });
      } else {
        await notify(tx, "withdrawal.requested", data, { permission: "withdrawal.approve", excludeUserIds: [tailorId] });
      }
      return w;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new DomainError("PENDING_WITHDRAWAL_EXISTS");
    throw e;
  }
}

export async function decideWithdrawal(
  actor: Actor,
  id: string,
  decision: { action: "approve" | "reject"; note?: string },
): Promise<WithdrawalRequest & { voucher?: Voucher }> {
  assertCan(actor, "withdrawal.approve");
  const note = decision.note?.trim() || null;
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.withdrawalRequest.updateMany({
      where: { id, status: "PENDING" },
      data: { status: decision.action === "approve" ? "APPROVED" : "REJECTED", decidedById: actor.id, decidedAt: new Date(), decisionNote: note },
    });
    if (claimed.count === 0) {
      const exists = await tx.withdrawalRequest.findUnique({ where: { id } });
      throw new DomainError(exists ? "ALREADY_REVIEWED" : "NOT_FOUND");
    }
    const w = await tx.withdrawalRequest.findUniqueOrThrow({ where: { id } });
    if (w.tailorId === actor.id) throw new DomainError("FORBIDDEN", "لا يمكنك البت في طلبك بنفسك"); // rolls back the claim
    if (decision.action === "reject") {
      await writeAudit(tx, { actorId: actor.id, action: "withdrawal.reject", entity: "WithdrawalRequest", entityId: id, data: { note } });
      await notify(tx, "withdrawal.rejected", { amountHalalas: w.amountHalalas, note, actorName: actor.name }, { userIds: [w.tailorId] });
      return w;
    }
    await lockTailor(tx, w.tailorId);
    const balance = (await getBalance(w.tailorId, tx)).amountHalalas;
    if (w.amountHalalas > balance && !can(actor, "withdrawal.approve_overdraft")) {
      throw new DomainError("OVERDRAFT_REQUIRES_PERMISSION"); // rolls back the claim: request stays PENDING
    }
    const entry = await postEntry(tx, {
      tailorId: w.tailorId, type: "WITHDRAWAL", pieces: 0, amountHalalas: -w.amountHalalas, withdrawalId: w.id,
      note: w.reason ?? "سحبية", createdById: actor.id,
    });
    const voucher = await issueVoucher(tx, {
      type: "PAYMENT", tailorId: w.tailorId, amountHalalas: w.amountHalalas, approvedById: actor.id, ledgerEntryId: entry.id,
      description: `سحبية${w.reason ? `: ${w.reason}` : ""}${w.amountHalalas > balance ? " (تتجاوز الرصيد — سلفة)" : ""}`,
    });
    await writeAudit(tx, { actorId: actor.id, action: "withdrawal.approve", entity: "WithdrawalRequest", entityId: id, data: { balanceBefore: balance, voucher: voucher.number } });
    await notify(tx, "withdrawal.approved", {
      amountHalalas: w.amountHalalas, voucherNumber: voucher.number, balanceHalalas: voucher.balanceAfterHalalas, actorName: actor.name,
    }, { userIds: [w.tailorId] }, { voucherId: voucher.id });
    return { ...w, voucher };
  });
}

export async function getWithdrawalPreview(actor: Actor, id: string) {
  assertCan(actor, "withdrawal.approve");
  const request = await prisma.withdrawalRequest.findUnique({ where: { id } });
  if (!request) throw new DomainError("NOT_FOUND");
  const tailor = await prisma.user.findUnique({ where: { id: request.tailorId }, select: { name: true } });
  const currentBalanceHalalas = (await getBalance(request.tailorId)).amountHalalas;
  const overdraftNow = request.amountHalalas > currentBalanceHalalas;
  return {
    request,
    tailorName: tailor?.name ?? "",
    currentBalanceHalalas,
    overdraftNow,
    differenceHalalas: Math.max(0, request.amountHalalas - currentBalanceHalalas),
    actorCanApprove: !overdraftNow || can(actor, "withdrawal.approve_overdraft"),
  };
}

export async function listWithdrawals(actor: Actor, opts: { status?: WithdrawalStatus; mine?: boolean } = {}) {
  const mine = opts.mine || !can(actor, "withdrawal.approve");
  const rows = await prisma.withdrawalRequest.findMany({
    where: { status: opts.status, tailorId: mine ? actor.id : undefined },
    orderBy: { createdAt: mine ? "desc" : "asc" },
    take: 200,
  });
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.tailorId))] } }, select: { id: true, name: true } });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return rows.map((r) => ({ ...r, tailorName: names.get(r.tailorId) ?? "" }));
}
