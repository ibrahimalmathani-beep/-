import { beforeEach, expect, test } from "vitest";
import { getSettlementPreview, settle } from "@/server/services/settlement";
import { getBalance, getStatement, reverseEntry } from "@/server/services/ledger";
import { prisma } from "@/server/db";
import { actorOf, credit, makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

test("settle zeroes the net, keeps all-time pieces, issues ت voucher", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const m = await makeUser({ role: "MANAGER" });
  await credit(t.id, 277, 1500, m.id); // 4,155.00
  expect((await getSettlementPreview(actorOf(m), t.id)).netHalalas).toBe(415500);
  const { voucher } = await settle(actorOf(m), t.id);
  expect(voucher.number).toBe("ت-000001");
  expect(await getBalance(t.id)).toMatchObject({ pieces: 277, amountHalalas: 0, piecesSinceSettlement: 0 });
  expect(await prisma.notification.count({ where: { userId: t.id, event: "settlement.done" } })).toBe(1);
});

test("nothing to settle at zero or negative; permission required", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const s = await makeUser({ role: "SUPERVISOR" });
  const m = await makeUser({ role: "MANAGER" });
  await expect(settle(actorOf(m), t.id)).rejects.toMatchObject({ code: "NOTHING_TO_SETTLE" });
  await expect(settle(actorOf(s), t.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("statement starts at last settlement; reversing it restores the net", async () => {
  const t = await makeUser({ role: "TAILOR" });
  const m = await makeUser({ role: "MANAGER" });
  await credit(t.id, 277, 1500, m.id);
  const { entry } = await settle(actorOf(m), t.id);
  await new Promise((r) => setTimeout(r, 5));
  await credit(t.id, 2, 1500, m.id);
  const st = await getStatement(actorOf(t), t.id);
  expect(st.entries.map((e) => e.type)).toEqual(["SETTLEMENT", "PRODUCTION"]);
  expect(st.closing).toBe(3000);
  await reverseEntry(actorOf(m), entry.id, "صرف خاطئ");
  expect((await getBalance(t.id)).amountHalalas).toBe(418500);
  expect((await getSettlementPreview(actorOf(m), t.id)).since).toBeNull();
  expect((await prisma.voucher.findUniqueOrThrow({ where: { ledgerEntryId: entry.id } })).cancelled).toBe(true);
});
