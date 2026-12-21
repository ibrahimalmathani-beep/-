import { mkdirSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Voucher, VoucherType } from "@prisma/client";
import { prisma, type Db } from "../db";
import { DomainError } from "../errors";
import { can, type Actor } from "../permissions";
import { getBalance } from "./ledger";
import { renderPdf } from "../pdf/render";
import { voucherHtml } from "../pdf/templates/voucher";

const PREFIX: Record<VoucherType, string> = { PAYMENT: "ص", DEDUCTION: "خ", SETTLEMENT: "ت" };
const FILE_PREFIX: Record<VoucherType, string> = { PAYMENT: "PAY", DEDUCTION: "DED", SETTLEMENT: "SET" };

export const storageDir = () => path.resolve(process.env.STORAGE_DIR ?? "./storage");

/** Atomically take the next number of a sequence inside the caller's transaction (gapless: rolls back with it). */
export async function nextCounter(tx: Db, key: string): Promise<number> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "Counter" ("key", "value") VALUES (${key}, 1)
    ON CONFLICT ("key") DO UPDATE SET "value" = "Counter"."value" + 1
    RETURNING "value"`;
  return Number(rows[0].value);
}

export async function issueVoucher(
  tx: Db,
  v: { type: VoucherType; tailorId: string; amountHalalas: number; description: string; approvedById: string; ledgerEntryId: string },
): Promise<Voucher> {
  const n = await nextCounter(tx, `voucher:${v.type}`);
  const number = `${PREFIX[v.type]}-${String(n).padStart(6, "0")}`;
  const bal = await getBalance(v.tailorId, tx);
  return tx.voucher.create({ data: { ...v, number, balanceAfterHalalas: bal.amountHalalas } });
}

export async function getVoucher(actor: Actor, id: string): Promise<Voucher> {
  const v = await prisma.voucher.findUnique({ where: { id } });
  if (!v) throw new DomainError("NOT_FOUND");
  if (v.tailorId !== actor.id && v.approvedById !== actor.id && !can(actor, "vouchers.view_all")) throw new DomainError("FORBIDDEN");
  return v;
}

export async function listVouchers(actor: Actor, opts: { tailorId?: string; take?: number } = {}): Promise<Voucher[]> {
  const where = can(actor, "vouchers.view_all")
    ? { tailorId: opts.tailorId }
    : opts.tailorId && opts.tailorId !== actor.id
      ? { tailorId: opts.tailorId, approvedById: actor.id } // staff without view_all: only what they approved
      : { tailorId: actor.id };
  return prisma.voucher.findMany({ where, orderBy: { createdAt: "desc" }, take: opts.take ?? 100 });
}

export function voucherFileName(v: Voucher): string {
  const n = v.number.split("-")[1];
  return `${FILE_PREFIX[v.type]}-${n}${v.cancelled ? "-cancelled" : ""}.pdf`;
}

/** Render the voucher PDF if missing or stale (cancellation), return its path. */
export async function ensureVoucherPdf(voucherId: string): Promise<string> {
  const v = await prisma.voucher.findUniqueOrThrow({ where: { id: voucherId } });
  const file = path.join(storageDir(), "vouchers", voucherFileName(v));
  if (v.pdfPath === file && existsSync(file)) return file;
  const [tailor, approver] = await Promise.all([
    prisma.user.findUnique({ where: { id: v.tailorId }, select: { name: true } }),
    prisma.user.findUnique({ where: { id: v.approvedById }, select: { name: true } }),
  ]);
  const pdf = await renderPdf(voucherHtml({ ...v, tailorName: tailor?.name ?? "", approverName: approver?.name ?? "" }));
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, pdf);
  await prisma.voucher.update({ where: { id: v.id }, data: { pdfPath: file } });
  return file;
}
