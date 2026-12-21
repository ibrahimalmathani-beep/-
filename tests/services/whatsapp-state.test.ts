import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { getWhatsAppState, recordConnectionState, requestRelink } from "@/server/services/whatsapp";
import { submitProduction } from "@/server/services/production";
import { actorOf, makeItem, makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

test("open → closed alerts settings.manage holders once, in-app only", async () => {
  const m = await makeUser({ role: "MANAGER" });
  await makeUser({ role: "SUPERVISOR" });
  await recordConnectionState("connecting");
  await recordConnectionState("closed");
  expect(await prisma.notification.count()).toBe(0);
  await recordConnectionState("open");
  await recordConnectionState("closed");
  await recordConnectionState("closed");
  const n = await prisma.notification.findMany({ where: { event: "whatsapp.disconnected" } });
  expect(n.map((x) => x.userId)).toEqual([m.id]);
  expect(await prisma.outboxMessage.count()).toBe(0);
});

test("qr is stored for the settings page and cleared once open", async () => {
  const m = await makeUser({ role: "MANAGER" });
  await recordConnectionState("qr", "QRDATA");
  expect(await getWhatsAppState(actorOf(m))).toMatchObject({ status: "qr", qr: "QRDATA" });
  await recordConnectionState("open");
  expect(await getWhatsAppState(actorOf(m))).toMatchObject({ status: "open", qr: null });
});

test("relink requires settings.manage and clears auth", async () => {
  const m = await makeUser({ role: "MANAGER" });
  const s = await makeUser({ role: "SUPERVISOR" });
  await prisma.whatsAppAuth.create({ data: { key: "creds", value: {} } });
  await expect(requestRelink(actorOf(s))).rejects.toMatchObject({ code: "FORBIDDEN" });
  await requestRelink(actorOf(m));
  expect(await prisma.whatsAppAuth.count()).toBe(0);
  expect((await getWhatsAppState(actorOf(m))).status).toBe("relink_requested");
});

test("app keeps working while WhatsApp is down: submit succeeds, outbox waits", async () => {
  const t = await makeUser();
  await makeUser({ role: "SUPERVISOR" });
  const item = await makeItem();
  await recordConnectionState("logged_out");
  await submitProduction(actorOf(t), { lines: [{ itemId: item.id, qty: 2 }] });
  expect(await prisma.notification.count({ where: { event: "production.submitted" } })).toBe(1);
  expect(await prisma.outboxMessage.count({ where: { status: "PENDING" } })).toBe(1);
});
