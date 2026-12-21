import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { recordDamage, recordFine } from "@/server/services/deductions";
import { getBalance } from "@/server/services/ledger";
import { actorOf, credit, makeItem, makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

test("damage and fine reduce pieces/amount and issue deduction vouchers", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const s = await makeUser({ role: "SUPERVISOR" });
  const item = await makeItem("ثوب", 1500);
  await credit(t.id, 420, 1500, s.id);
  const d = await recordDamage(actorOf(s), { tailorId: t.id, itemId: item.id, qty: "3" });
  expect(await getBalance(t.id)).toMatchObject({ pieces: 417, amountHalalas: 625500 });
  expect(d.voucher.number).toBe("خ-000001");
  expect(d.voucher.balanceAfterHalalas).toBe(625500);
  const f = await recordFine(actorOf(s), { tailorId: t.id, amountHalalas: 10000, reason: "تأخير" });
  expect(await getBalance(t.id)).toMatchObject({ pieces: 417, amountHalalas: 615500 });
  expect(f.voucher.number).toBe("خ-000002");
  const out = await prisma.outboxMessage.findMany({ where: { userId: t.id }, orderBy: { createdAt: "asc" } });
  expect(out.map((o) => o.voucherId)).toEqual([d.voucher.id, f.voucher.id]);
});

test("damage price override", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const s = await makeUser({ role: "SUPERVISOR" });
  const item = await makeItem("ثوب", 1500);
  await recordDamage(actorOf(s), { tailorId: t.id, itemId: item.id, qty: 2, unitPriceHalalas: 1000 });
  expect(await getBalance(t.id)).toMatchObject({ pieces: -2, amountHalalas: -2000 });
});

test("validation and permissions", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const s = await makeUser({ role: "SUPERVISOR" });
  const item = await makeItem("ثوب", 1500);
  await expect(recordFine(actorOf(s), { tailorId: t.id, amountHalalas: 100, reason: " " })).rejects.toMatchObject({ code: "VALIDATION" });
  await expect(recordFine(actorOf(s), { tailorId: t.id, amountHalalas: 0, reason: "x" })).rejects.toMatchObject({ code: "VALIDATION" });
  await expect(recordFine(actorOf(s), { tailorId: s.id, amountHalalas: 100, reason: "x" })).rejects.toMatchObject({ code: "VALIDATION" });
  await expect(recordFine(actorOf(t), { tailorId: t.id, amountHalalas: 100, reason: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(recordDamage(actorOf(s), { tailorId: t.id, itemId: item.id, qty: "0" })).rejects.toMatchObject({ code: "VALIDATION" });
});
