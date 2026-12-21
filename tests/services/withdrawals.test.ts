import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { decideWithdrawal, getWithdrawalPreview, requestWithdrawal } from "@/server/services/withdrawals";
import { recordFine } from "@/server/services/deductions";
import { getBalance } from "@/server/services/ledger";
import { actorOf, credit, makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

async function setup() {
  const t = await makeUser({ role: "TAILOR", name: "أحمد" });
  const s = await makeUser({ role: "SUPERVISOR", name: "سالم" });
  const m = await makeUser({ role: "MANAGER", name: "المدير" });
  return { t, s, m };
}

test("normal request → supervisors notified → approve → voucher and deduction", async () => {
  const { t, s, m } = await setup();
  await credit(t.id, 220, 1000, s.id); // 2,200.00
  const w = await requestWithdrawal(actorOf(t), { amount: "1000" });
  expect(w.overdraftAtRequest).toBe(false);
  const ev = await prisma.notification.findMany({ where: { event: "withdrawal.requested" } });
  expect(ev.map((n) => n.userId).sort()).toEqual([s.id, m.id].sort());
  const r = await decideWithdrawal(actorOf(s), w.id, { action: "approve" });
  expect(r.voucher?.number).toBe("ص-000001");
  expect((await getBalance(t.id)).amountHalalas).toBe(120000);
});

test("overdraft: supervisor blocked, manager approves into negative", async () => {
  const { t, s, m } = await setup();
  await credit(t.id, 220, 1000, s.id);
  const w = await requestWithdrawal(actorOf(t), { amount: "٣٠٠٠" });
  expect(w.overdraftAtRequest).toBe(true);
  expect(w.availableAtRequestHalalas).toBe(220000);
  const n = await prisma.notification.findFirstOrThrow({ where: { userId: s.id, event: "withdrawal.overdraft_requested" } });
  expect(n.body).toContain("800.00");
  const p = await getWithdrawalPreview(actorOf(s), w.id);
  expect(p).toMatchObject({ overdraftNow: true, differenceHalalas: 80000, actorCanApprove: false });
  await expect(decideWithdrawal(actorOf(s), w.id, { action: "approve" })).rejects.toMatchObject({ code: "OVERDRAFT_REQUIRES_PERMISSION" });
  expect((await prisma.withdrawalRequest.findUniqueOrThrow({ where: { id: w.id } })).status).toBe("PENDING");
  await decideWithdrawal(actorOf(m), w.id, { action: "approve" });
  expect((await getBalance(t.id)).amountHalalas).toBe(-80000);
});

test("balance drops between request and approval → re-evaluated at approval", async () => {
  const { t, s } = await setup();
  await credit(t.id, 220, 1000, s.id);
  const w = await requestWithdrawal(actorOf(t), { amount: "2000" });
  expect(w.overdraftAtRequest).toBe(false);
  await recordFine(actorOf(s), { tailorId: t.id, amountHalalas: 50000, reason: "تأخير" });
  await expect(decideWithdrawal(actorOf(s), w.id, { action: "approve" })).rejects.toMatchObject({ code: "OVERDRAFT_REQUIRES_PERMISSION" });
});

test("one pending request at a time; allowed again after rejection", async () => {
  const { t, s } = await setup();
  const w = await requestWithdrawal(actorOf(t), { amount: "10" });
  await expect(requestWithdrawal(actorOf(t), { amount: "10" })).rejects.toMatchObject({ code: "PENDING_WITHDRAWAL_EXISTS" });
  await decideWithdrawal(actorOf(s), w.id, { action: "reject", note: "لاحقًا" });
  await requestWithdrawal(actorOf(t), { amount: "10" });
  expect(await prisma.notification.count({ where: { userId: t.id, event: "withdrawal.rejected" } })).toBe(1);
});

test("double decision → ALREADY_REVIEWED", async () => {
  const { t, s, m } = await setup();
  await credit(t.id, 10, 1000, s.id);
  const w = await requestWithdrawal(actorOf(t), { amount: "10" });
  const res = await Promise.allSettled([decideWithdrawal(actorOf(s), w.id, { action: "approve" }), decideWithdrawal(actorOf(m), w.id, { action: "approve" })]);
  expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(await prisma.voucher.count()).toBe(1);
});

test("on-behalf by approver; tailors cannot request for others", async () => {
  const { t, s } = await setup();
  const t2 = await makeUser({ role: "TAILOR" });
  const w = await requestWithdrawal(actorOf(s), { amount: "50", tailorId: t.id });
  expect(w).toMatchObject({ tailorId: t.id, onBehalfById: s.id });
  await expect(requestWithdrawal(actorOf(t2), { amount: "50", tailorId: t.id })).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("negative balance repays from next production", async () => {
  const { t, s, m } = await setup();
  const w = await requestWithdrawal(actorOf(t), { amount: "800" });
  await decideWithdrawal(actorOf(m), w.id, { action: "approve" });
  await credit(t.id, 10, 1500, s.id);
  expect((await getBalance(t.id)).amountHalalas).toBe(-65000);
});

test("invalid amount", async () => {
  const { t } = await setup();
  await expect(requestWithdrawal(actorOf(t), { amount: "0" })).rejects.toMatchObject({ code: "VALIDATION" });
  await expect(requestWithdrawal(actorOf(t), { amount: "abc" })).rejects.toMatchObject({ code: "VALIDATION" });
});

test("nobody approves their own withdrawal", async () => {
  const { s, m } = await setup();
  await credit(m.id, 10, 1000, s.id);
  const w = await requestWithdrawal(actorOf(m), { amount: "50" });
  await expect(decideWithdrawal(actorOf(m), w.id, { action: "approve" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect((await prisma.withdrawalRequest.findUniqueOrThrow({ where: { id: w.id } })).status).toBe("PENDING");
  expect((await decideWithdrawal(actorOf(s), w.id, { action: "approve" })).status).toBe("APPROVED");
});
