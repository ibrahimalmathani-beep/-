import { beforeEach, describe, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { cancelProduction, listPendingProduction, reviewProduction, submitProduction } from "@/server/services/production";
import { getBalance, getStatement, reverseEntry } from "@/server/services/ledger";
import { riyadhToday } from "@/lib/time";
import { actorOf, makeItem, makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

async function setup() {
  const tailor = await makeUser({ role: "TAILOR", name: "أحمد" });
  const sup = await makeUser({ role: "SUPERVISOR", name: "سالم" });
  const item = await makeItem("ثوب", 1500);
  return { tailor, sup, item };
}

function daysAgo(n: number) {
  const d = new Date(Date.now() - n * 86_400_000);
  return riyadhToday(d);
}

describe("submit", () => {
  test("notifies reviewers; accepts Arabic digits", async () => {
    const { tailor, sup, item } = await setup();
    const e = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: "١٢" }, { itemName: "عباية سوداء", qty: 3 }] });
    expect(e.status).toBe("PENDING");
    expect(e.dayKey).toBe(riyadhToday());
    const lines = await prisma.productionLine.findMany({ where: { entryId: e.id }, orderBy: { qtySubmitted: "desc" } });
    expect(lines.map((l) => [l.itemName, l.qtySubmitted])).toEqual([["ثوب", 12], ["عباية سوداء", 3]]);
    const n = await prisma.notification.findFirstOrThrow({ where: { userId: sup.id } });
    expect(n.event).toBe("production.submitted");
  });

  test("date window: today..3 days back", async () => {
    const { tailor, item } = await setup();
    await submitProduction(actorOf(tailor), { dayKey: daysAgo(3), lines: [{ itemId: item.id, qty: 1 }] });
    await expect(submitProduction(actorOf(tailor), { dayKey: daysAgo(4), lines: [{ itemId: item.id, qty: 1 }] }))
      .rejects.toMatchObject({ code: "DATE_OUT_OF_RANGE" });
  });

  test("validation: needs lines, qty, item", async () => {
    const { tailor, item, sup } = await setup();
    await expect(submitProduction(actorOf(tailor), { lines: [] })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: "0" }] })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(submitProduction(actorOf(tailor), { lines: [{ itemName: "  ", qty: 2 }] })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(submitProduction(actorOf(sup), { lines: [{ itemId: item.id, qty: 2 }] })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("review", () => {
  test("nobody approves their own production, even holding both permissions", async () => {
    const { item } = await setup();
    const m = await makeUser({ role: "MANAGER" });
    const e = await submitProduction(actorOf(m), { lines: [{ itemId: item.id, qty: 5 }] });
    const [line] = await prisma.productionLine.findMany({ where: { entryId: e.id } });
    await expect(reviewProduction(actorOf(m), e.id, { action: "approve", lines: [{ lineId: line.id, qtyApproved: 5, unitPriceHalalas: 1500 }] }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await prisma.ledgerEntry.count()).toBe(0);
    expect((await listPendingProduction(actorOf(m))).map((x) => x.id)).not.toContain(e.id);
  });

  test("approve 10 × 15.00 → ledger + balance + notification", async () => {
    const { tailor, sup, item } = await setup();
    const e = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 10 }] });
    const [line] = await prisma.productionLine.findMany({ where: { entryId: e.id } });
    const r = await reviewProduction(actorOf(sup), e.id, { action: "approve", lines: [{ lineId: line.id, qtyApproved: 10, unitPriceHalalas: 1500 }] });
    expect(r.status).toBe("APPROVED");
    expect(r.reviewerId).toBe(sup.id);
    expect(await getBalance(tailor.id)).toMatchObject({ pieces: 10, amountHalalas: 15000 });
    const n = await prisma.notification.findMany({ where: { userId: tailor.id } });
    expect(n.map((x) => x.event)).toEqual(["production.approved"]);
  });

  test("quantity change needs a reason and marks ADJUSTED", async () => {
    const { tailor, sup, item } = await setup();
    const e = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 10 }] });
    const [line] = await prisma.productionLine.findMany({ where: { entryId: e.id } });
    const dec = { action: "approve" as const, lines: [{ lineId: line.id, qtyApproved: 8, unitPriceHalalas: 1500 }] };
    await expect(reviewProduction(actorOf(sup), e.id, dec)).rejects.toMatchObject({ code: "VALIDATION" });
    const r = await reviewProduction(actorOf(sup), e.id, { ...dec, reason: "قطعتان فيهما عيب" });
    expect(r.status).toBe("ADJUSTED");
    expect(await getBalance(tailor.id)).toMatchObject({ pieces: 8, amountHalalas: 12000 });
    const n = await prisma.notification.findFirstOrThrow({ where: { userId: tailor.id } });
    expect(n.event).toBe("production.adjusted");
    expect(n.body).toContain("10");
  });

  test("new item needs a price; can be added to catalog", async () => {
    const { tailor, sup } = await setup();
    const e = await submitProduction(actorOf(tailor), { lines: [{ itemName: "عباية", qty: 2 }] });
    const [line] = await prisma.productionLine.findMany({ where: { entryId: e.id } });
    await expect(reviewProduction(actorOf(sup), e.id, { action: "approve", lines: [{ lineId: line.id, qtyApproved: 2, unitPriceHalalas: 0 }] }))
      .rejects.toMatchObject({ code: "VALIDATION" });
    await reviewProduction(actorOf(sup), e.id, { action: "approve", lines: [{ lineId: line.id, qtyApproved: 2, unitPriceHalalas: 2500, addToCatalog: true }] });
    expect(await prisma.item.findUnique({ where: { name: "عباية" } })).toMatchObject({ priceHalalas: 2500 });
  });

  test("every line must be reviewed", async () => {
    const { tailor, sup, item } = await setup();
    const e = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 1 }, { itemName: "x", qty: 1 }] });
    const [line] = await prisma.productionLine.findMany({ where: { entryId: e.id } });
    await expect(reviewProduction(actorOf(sup), e.id, { action: "approve", lines: [{ lineId: line.id, qtyApproved: 1, unitPriceHalalas: 1500 }] }))
      .rejects.toMatchObject({ code: "VALIDATION" });
  });

  test("reject requires reason, adds nothing", async () => {
    const { tailor, sup, item } = await setup();
    const e = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 10 }] });
    await expect(reviewProduction(actorOf(sup), e.id, { action: "reject", reason: " " })).rejects.toMatchObject({ code: "VALIDATION" });
    await reviewProduction(actorOf(sup), e.id, { action: "reject", reason: "مكرر" });
    expect(await prisma.ledgerEntry.count()).toBe(0);
  });

  test("two supervisors at the same moment → exactly one wins", async () => {
    const { tailor, sup, item } = await setup();
    const sup2 = await makeUser({ role: "SUPERVISOR" });
    const e = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 10 }] });
    const [line] = await prisma.productionLine.findMany({ where: { entryId: e.id } });
    const dec = { action: "approve" as const, lines: [{ lineId: line.id, qtyApproved: 10, unitPriceHalalas: 1500 }] };
    const res = await Promise.allSettled([reviewProduction(actorOf(sup), e.id, dec), reviewProduction(actorOf(sup2), e.id, dec)]);
    expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rej = res.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rej.reason).toMatchObject({ code: "ALREADY_REVIEWED" });
    expect(await prisma.ledgerEntry.count()).toBe(1);
  });

  test("pending list is oldest first and excludes reviewed", async () => {
    const { tailor, sup, item } = await setup();
    const a = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 1 }] });
    const b = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 2 }] });
    await reviewProduction(actorOf(sup), a.id, { action: "reject", reason: "x" });
    expect((await listPendingProduction(actorOf(sup))).map((e) => e.id)).toEqual([b.id]);
  });
});

describe("cancel", () => {
  test("own pending only", async () => {
    const { tailor, sup, item } = await setup();
    const other = await makeUser({ role: "TAILOR" });
    const e = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 1 }] });
    await expect(cancelProduction(actorOf(other), e.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const e2 = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 1 }] });
    await reviewProduction(actorOf(sup), e2.id, { action: "reject", reason: "x" });
    await expect(cancelProduction(actorOf(tailor), e2.id)).rejects.toMatchObject({ code: "VALIDATION" });
    expect((await cancelProduction(actorOf(tailor), e.id)).status).toBe("CANCELLED");
  });
});

describe("ledger", () => {
  test("reversal restores balance once; reversals cannot be reversed", async () => {
    const { tailor, sup, item } = await setup();
    const e = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 10 }] });
    const [line] = await prisma.productionLine.findMany({ where: { entryId: e.id } });
    await reviewProduction(actorOf(sup), e.id, { action: "approve", lines: [{ lineId: line.id, qtyApproved: 10, unitPriceHalalas: 1500 }] });
    const entry = await prisma.ledgerEntry.findFirstOrThrow();
    await expect(reverseEntry(actorOf(sup), entry.id, "")).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(reverseEntry(actorOf(tailor), entry.id, "x")).rejects.toMatchObject({ code: "FORBIDDEN" });
    const rev = await reverseEntry(actorOf(sup), entry.id, "خطأ إدخال");
    expect(await getBalance(tailor.id)).toMatchObject({ pieces: 0, amountHalalas: 0 });
    await expect(reverseEntry(actorOf(sup), entry.id, "مرة ثانية")).rejects.toMatchObject({ code: "ALREADY_REVERSED" });
    await expect(reverseEntry(actorOf(sup), rev.id, "x")).rejects.toMatchObject({ code: "VALIDATION" });
    expect(await prisma.notification.count({ where: { userId: tailor.id, event: "ledger.reversed" } })).toBe(1);
  });

  test("statement: running balance; tailors see only their own", async () => {
    const { tailor, sup, item } = await setup();
    const other = await makeUser({ role: "TAILOR" });
    const e = await submitProduction(actorOf(tailor), { lines: [{ itemId: item.id, qty: 4 }] });
    const [line] = await prisma.productionLine.findMany({ where: { entryId: e.id } });
    await reviewProduction(actorOf(sup), e.id, { action: "approve", lines: [{ lineId: line.id, qtyApproved: 4, unitPriceHalalas: 1500 }] });
    const st = await getStatement(actorOf(tailor), tailor.id);
    expect(st.entries.map((x) => x.runningHalalas)).toEqual([6000]);
    expect(st.closing).toBe(6000);
    await expect(getStatement(actorOf(other), tailor.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  test("statement: supervisors (no reports.view) can read a tailor's statement", async () => {
    const { tailor, sup } = await setup();
    expect(sup.permissions).not.toContain("reports.view");
    const st = await getStatement(actorOf(sup), tailor.id);
    expect(st.entries).toEqual([]);
  });
});
