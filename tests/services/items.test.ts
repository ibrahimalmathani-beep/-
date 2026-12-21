import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { createItem, listItems, updateItem } from "@/server/services/items";
import { actorOf, makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

test("create requires items.manage", async () => {
  const t = await makeUser({ role: "TAILOR" });
  await expect(createItem(actorOf(t), { name: "ثوب", priceHalalas: 1500 })).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("trims name, rejects duplicates and non-positive price", async () => {
  const s = await makeUser({ role: "SUPERVISOR" });
  const i = await createItem(actorOf(s), { name: "  ثوب  ", priceHalalas: 1500 });
  expect(i.name).toBe("ثوب");
  await expect(createItem(actorOf(s), { name: "ثوب", priceHalalas: 1000 })).rejects.toMatchObject({ code: "VALIDATION" });
  await expect(createItem(actorOf(s), { name: "عباية", priceHalalas: 0 })).rejects.toMatchObject({ code: "VALIDATION" });
  await expect(createItem(actorOf(s), { name: "", priceHalalas: 100 })).rejects.toMatchObject({ code: "VALIDATION" });
});

test("listItems hides inactive by default", async () => {
  const s = await makeUser({ role: "SUPERVISOR" });
  const a = await createItem(actorOf(s), { name: "ثوب", priceHalalas: 1500 });
  await createItem(actorOf(s), { name: "عباية", priceHalalas: 2500 });
  await updateItem(actorOf(s), a.id, { active: false });
  expect((await listItems()).map((i) => i.name)).toEqual(["عباية"]);
  expect(await listItems({ includeInactive: true })).toHaveLength(2);
});

test("changing price leaves existing line prices untouched", async () => {
  const s = await makeUser({ role: "SUPERVISOR" });
  const t = await makeUser({ role: "TAILOR" });
  const i = await createItem(actorOf(s), { name: "ثوب", priceHalalas: 1500 });
  const e = await prisma.productionEntry.create({
    data: { tailorId: t.id, dayKey: "2026-12-21", lines: { create: { itemId: i.id, itemName: "ثوب", qtySubmitted: 5, qtyApproved: 5, unitPriceHalalas: 1500 } } },
    include: { lines: true },
  });
  await updateItem(actorOf(s), i.id, { priceHalalas: 2000 });
  expect((await prisma.productionLine.findUniqueOrThrow({ where: { id: e.lines[0].id } })).unitPriceHalalas).toBe(1500);
});
