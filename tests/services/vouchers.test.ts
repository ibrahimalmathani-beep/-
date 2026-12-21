import { beforeEach, expect, test } from "vitest";
import { readFileSync, rmSync } from "node:fs";
import { prisma } from "@/server/db";
import { ensureVoucherPdf, getVoucher, issueVoucher, listVouchers } from "@/server/services/vouchers";
import { postEntry } from "@/server/services/ledger";
import { actorOf, makeUser, resetDb } from "../helpers/db";

process.env.STORAGE_DIR = "/tmp/claude-0/s/399499386162/scratchpad/storage-test";

beforeEach(async () => {
  await resetDb();
  rmSync(process.env.STORAGE_DIR!, { recursive: true, force: true });
});

async function issue(type: "PAYMENT" | "DEDUCTION", tailorId: string, by: string) {
  return prisma.$transaction(async (tx) => {
    const e = await postEntry(tx, { tailorId, type: type === "PAYMENT" ? "WITHDRAWAL" : "FINE", pieces: 0, amountHalalas: -100, createdById: by });
    return issueVoucher(tx, { type, tailorId, amountHalalas: 100, description: "اختبار", approvedById: by, ledgerEntryId: e.id });
  });
}

test("20 concurrent PAYMENT vouchers are gapless and unique; DEDUCTION has its own sequence", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const m = await makeUser({ role: "MANAGER" });
  const vs = await Promise.all(Array.from({ length: 20 }, () => issue("PAYMENT", t.id, m.id)));
  const nums = vs.map((v) => v.number).sort();
  expect(nums).toEqual(Array.from({ length: 20 }, (_, i) => `ص-${String(i + 1).padStart(6, "0")}`));
  expect((await issue("DEDUCTION", t.id, m.id)).number).toBe("خ-000001");
});

test("balanceAfter reflects ledger inside the transaction", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const m = await makeUser({ role: "MANAGER" });
  const v = await issue("PAYMENT", t.id, m.id);
  expect(v.balanceAfterHalalas).toBe(-100);
});

test("tailor sees own voucher only; vouchers.view_all sees any", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const other = await makeUser({ role: "TAILOR" });
  const m = await makeUser({ role: "MANAGER" });
  const v = await issue("PAYMENT", t.id, m.id);
  expect((await getVoucher(actorOf(t), v.id)).id).toBe(v.id);
  await expect(getVoucher(actorOf(other), v.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect((await getVoucher(actorOf(m), v.id)).id).toBe(v.id);
});

test("a supervisor sees vouchers they approved, not others'", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const s1 = await makeUser({ role: "SUPERVISOR" });
  const s2 = await makeUser({ role: "SUPERVISOR" });
  const mine = await issue("DEDUCTION", t.id, s1.id);
  const theirs = await issue("DEDUCTION", t.id, s2.id);
  expect((await getVoucher(actorOf(s1), mine.id)).id).toBe(mine.id);
  await expect(getVoucher(actorOf(s1), theirs.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect((await listVouchers(actorOf(s1), { tailorId: t.id })).map((v) => v.id)).toEqual([mine.id]);
});

test("ensureVoucherPdf writes a PDF once and re-renders after cancellation", async () => {
  const t = await makeUser({ role: "TAILOR", name: "أحمد" });
  const m = await makeUser({ role: "MANAGER", name: "المدير" });
  const v = await issue("PAYMENT", t.id, m.id);
  const p1 = await ensureVoucherPdf(v.id);
  expect(readFileSync(p1).subarray(0, 4).toString()).toBe("%PDF");
  expect(await ensureVoucherPdf(v.id)).toBe(p1);
  await prisma.voucher.update({ where: { id: v.id }, data: { cancelled: true } });
  const p2 = await ensureVoucherPdf(v.id);
  expect(p2).not.toBe(p1);
  expect(p2).toContain("cancelled");
}, 60000);
