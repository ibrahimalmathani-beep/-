import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

test("only one PENDING withdrawal per tailor", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const base = { tailorId: t.id, amountHalalas: 100, availableAtRequestHalalas: 0, overdraftAtRequest: true };
  await prisma.withdrawalRequest.create({ data: { ...base, status: "PENDING" } });
  await expect(prisma.withdrawalRequest.create({ data: { ...base, status: "PENDING" } })).rejects.toMatchObject({ code: "P2002" });
  await prisma.withdrawalRequest.create({ data: { ...base, status: "APPROVED" } });
});

test("a ledger entry can be reversed only once", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const e = await prisma.ledgerEntry.create({ data: { tailorId: t.id, type: "FINE", pieces: 0, amountHalalas: -100, createdById: t.id } });
  const rev = { tailorId: t.id, type: "REVERSAL" as const, pieces: 0, amountHalalas: 100, createdById: t.id, reversalOfId: e.id };
  await prisma.ledgerEntry.create({ data: rev });
  await expect(prisma.ledgerEntry.create({ data: rev })).rejects.toMatchObject({ code: "P2002" });
});
