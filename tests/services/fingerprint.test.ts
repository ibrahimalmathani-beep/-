import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { dailyApprovedPieces } from "@/server/services/ledger";
import { makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

const now = new Date("2026-12-22T09:00:00Z"); // 12:00 Riyadh

async function add(tailorId: string, by: string, at: string, type: "PRODUCTION" | "FINE" | "REVERSAL", pieces: number, reversalOfId?: string) {
  return prisma.ledgerEntry.create({ data: { tailorId, type, pieces, amountHalalas: pieces * 100, createdById: by, createdAt: new Date(at), reversalOfId } });
}

test("returns one value per Riyadh day, oldest first, ending today", async () => {
  const t = await makeUser();
  const m = await makeUser({ role: "MANAGER" });
  await add(t.id, m.id, "2026-12-22T05:00:00Z", "PRODUCTION", 7);
  await add(t.id, m.id, "2026-12-21T22:00:00Z", "PRODUCTION", 3); // 01:00 on the 22nd in Riyadh
  await add(t.id, m.id, "2026-12-20T10:00:00Z", "PRODUCTION", 12);
  const days = await dailyApprovedPieces(t.id, 3, now);
  expect(days).toEqual([12, 0, 10]);
});

test("ignores other tailors, other entry types and days outside the window", async () => {
  const t = await makeUser();
  const other = await makeUser();
  const m = await makeUser({ role: "MANAGER" });
  await add(other.id, m.id, "2026-12-22T05:00:00Z", "PRODUCTION", 9);
  await add(t.id, m.id, "2026-12-22T05:00:00Z", "FINE", 0);
  await add(t.id, m.id, "2026-12-01T05:00:00Z", "PRODUCTION", 50);
  expect(await dailyApprovedPieces(t.id, 2, now)).toEqual([0, 0]);
});

test("a reversed production no longer counts on the day it was approved", async () => {
  const t = await makeUser();
  const m = await makeUser({ role: "MANAGER" });
  const p = await add(t.id, m.id, "2026-12-21T08:00:00Z", "PRODUCTION", 8);
  await add(t.id, m.id, "2026-12-22T08:00:00Z", "REVERSAL", -8, p.id);
  expect(await dailyApprovedPieces(t.id, 2, now)).toEqual([0, 0]);
});
