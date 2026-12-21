import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { processOutbox, RETRY_MINUTES } from "@/worker/outbox";
import type { MessageChannel } from "@/worker/channel";
import { makeUser, resetDb } from "../helpers/db";

process.env.STORAGE_DIR = "/tmp/claude-0/s/399499386162/scratchpad/storage-test";
beforeEach(resetDb);

function fake(opts: { ready?: boolean; fail?: boolean } = {}) {
  const sent: { kind: string; phone: string; text: string; file?: string }[] = [];
  const ch: MessageChannel = {
    isReady: () => opts.ready ?? true,
    async sendText(phone, text) {
      if (opts.fail) throw new Error("boom");
      sent.push({ kind: "text", phone, text });
    },
    async sendDocument(phone, _buf, fileName, caption) {
      if (opts.fail) throw new Error("boom");
      sent.push({ kind: "doc", phone, text: caption, file: fileName });
    },
  };
  return { ch, sent };
}

async function queue(n: number) {
  const u = await makeUser();
  for (let i = 0; i < n; i++) {
    await prisma.outboxMessage.create({ data: { userId: u.id, phone: u.phone, text: `رسالة ${i}`, createdAt: new Date(Date.now() - (n - i) * 1000) } });
  }
  return u;
}

test("does nothing when channel is not ready", async () => {
  await queue(2);
  const { ch, sent } = fake({ ready: false });
  expect(await processOutbox(ch, { gapMs: 0 })).toEqual({ sent: 0, failed: 0 });
  expect(sent).toHaveLength(0);
  expect(await prisma.outboxMessage.count({ where: { status: "PENDING" } })).toBe(2);
});

test("sends oldest first and marks SENT", async () => {
  await queue(3);
  const { ch, sent } = fake();
  expect(await processOutbox(ch, { gapMs: 0 })).toEqual({ sent: 3, failed: 0 });
  expect(sent.map((s) => s.text)).toEqual(["رسالة 0", "رسالة 1", "رسالة 2"]);
  expect(await prisma.outboxMessage.count({ where: { status: "SENT" } })).toBe(3);
});

test("failure schedules retries and FAILED after the 5th", async () => {
  await queue(1);
  const { ch } = fake({ fail: true });
  let now = new Date();
  await processOutbox(ch, { gapMs: 0, now });
  let m = await prisma.outboxMessage.findFirstOrThrow();
  expect(m.attempts).toBe(1);
  expect(m.nextAttemptAt.getTime()).toBe(now.getTime() + RETRY_MINUTES[0] * 60_000);
  for (let i = 1; i < 5; i++) {
    now = new Date(m.nextAttemptAt.getTime() + 1);
    await processOutbox(ch, { gapMs: 0, now });
    m = await prisma.outboxMessage.findFirstOrThrow();
  }
  expect(m.attempts).toBe(5);
  expect(m.status).toBe("FAILED");
  expect(m.lastError).toContain("boom");
});

test("not yet due messages are skipped", async () => {
  const u = await makeUser();
  await prisma.outboxMessage.create({ data: { userId: u.id, phone: u.phone, text: "لاحقًا", nextAttemptAt: new Date(Date.now() + 60_000) } });
  const { ch, sent } = fake();
  await processOutbox(ch, { gapMs: 0 });
  expect(sent).toHaveLength(0);
});

test("voucher attachment goes as a document", async () => {
  const t = await makeUser({ name: "أحمد" });
  const m = await makeUser({ role: "MANAGER" });
  const e = await prisma.ledgerEntry.create({ data: { tailorId: t.id, type: "FINE", pieces: 0, amountHalalas: -100, createdById: m.id } });
  const v = await prisma.voucher.create({ data: { type: "DEDUCTION", number: "خ-000001", tailorId: t.id, amountHalalas: 100, description: "غرامة", approvedById: m.id, ledgerEntryId: e.id, balanceAfterHalalas: -100 } });
  await prisma.outboxMessage.create({ data: { userId: t.id, phone: t.phone, text: "سند", voucherId: v.id } });
  const { ch, sent } = fake();
  await processOutbox(ch, { gapMs: 0 });
  expect(sent).toEqual([{ kind: "doc", phone: t.phone, text: "سند", file: "DED-000001.pdf" }]);
}, 60000);
