import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { listNotifications, markNotificationsRead, notify } from "@/server/notifications/notify";
import { render } from "@/server/notifications/templates";
import { actorOf, makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

const data = { tailorName: "أحمد", count: 3 };

test("permission fan-out reaches every active holder and nobody else", async () => {
  const s1 = await makeUser({ role: "SUPERVISOR" });
  const s2 = await makeUser({ role: "SUPERVISOR" });
  await makeUser({ role: "TAILOR" });
  await prisma.$transaction((tx) => notify(tx, "production.submitted", data, { permission: "production.review" }));
  const rows = await prisma.notification.findMany();
  expect(rows.map((r) => r.userId).sort()).toEqual([s1.id, s2.id].sort());
  expect(await prisma.outboxMessage.count()).toBe(2);
});

test("whatsappEnabled=false gets in-app only", async () => {
  const s = await makeUser({ role: "SUPERVISOR", whatsappEnabled: false });
  await prisma.$transaction((tx) => notify(tx, "production.submitted", data, { userIds: [s.id] }));
  expect(await prisma.notification.count()).toBe(1);
  expect(await prisma.outboxMessage.count()).toBe(0);
});

test("recipients by id and permission are de-duplicated; exclusions respected", async () => {
  const s = await makeUser({ role: "SUPERVISOR" });
  const s2 = await makeUser({ role: "SUPERVISOR" });
  await prisma.$transaction((tx) => notify(tx, "production.submitted", data, { userIds: [s.id], permission: "production.review", excludeUserIds: [s2.id] }));
  expect((await prisma.notification.findMany()).map((r) => r.userId)).toEqual([s.id]);
});

test("whatsapp.disconnected is in-app only", async () => {
  const m = await makeUser({ role: "MANAGER" });
  await prisma.$transaction((tx) => notify(tx, "whatsapp.disconnected", {}, { userIds: [m.id] }));
  expect(await prisma.notification.count()).toBe(1);
  expect(await prisma.outboxMessage.count()).toBe(0);
});

test("outbox carries phone, text and attachment ids", async () => {
  const t = await makeUser({ role: "TAILOR" });
  await prisma.$transaction((tx) => notify(tx, "fine.recorded", { amountHalalas: 10000, reason: "تأخير", balanceHalalas: 600000, actorName: "سالم" }, { userIds: [t.id] }, { voucherId: "v1" }));
  const o = await prisma.outboxMessage.findFirstOrThrow();
  expect(o.phone).toBe(t.phone);
  expect(o.voucherId).toBe("v1");
  expect(o.text).toContain("100.00");
  expect(o.text).toContain("6,000.00");
});

test("adjusted template shows before and after", () => {
  const r = render("production.adjusted", { lines: [{ itemName: "ثوب", before: 10, after: 8 }], reason: "عيوب", balanceHalalas: 12000, actorName: "سالم" });
  expect(r.body).toContain("10");
  expect(r.body).toContain("8");
  expect(r.body).toContain("ثوب");
});

test("markNotificationsRead only touches own rows", async () => {
  const a = await makeUser({ role: "TAILOR" });
  const b = await makeUser({ role: "TAILOR" });
  await prisma.$transaction((tx) => notify(tx, "decision.issued", { title: "قرار" }, { userIds: [a.id, b.id] }));
  const bRow = await prisma.notification.findFirstOrThrow({ where: { userId: b.id } });
  await markNotificationsRead(actorOf(a), [bRow.id]);
  expect((await prisma.notification.findUniqueOrThrow({ where: { id: bRow.id } })).readAt).toBeNull();
  await markNotificationsRead(actorOf(a), "all");
  expect(await listNotifications(actorOf(a), { unreadOnly: true })).toHaveLength(0);
  expect(await listNotifications(actorOf(b), { unreadOnly: true })).toHaveLength(1);
});
