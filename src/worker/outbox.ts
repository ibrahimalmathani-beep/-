import { readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@/server/db";
import { ensureVoucherPdf } from "@/server/services/vouchers";
import type { MessageChannel } from "./channel";

export const RETRY_MINUTES = [1, 5, 15, 60, 360];
export const MAX_ATTEMPTS = RETRY_MINUTES.length;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function processOutbox(
  channel: MessageChannel,
  opts: { now?: Date; gapMs?: number; limit?: number } = {},
): Promise<{ sent: number; failed: number }> {
  if (!channel.isReady()) return { sent: 0, failed: 0 };
  const now = opts.now ?? new Date();
  const gap = opts.gapMs ?? 4000;
  const due = await prisma.outboxMessage.findMany({
    where: { status: "PENDING", nextAttemptAt: { lte: now } },
    orderBy: { createdAt: "asc" },
    take: opts.limit ?? 20,
  });
  let sent = 0, failed = 0;
  for (const [i, m] of due.entries()) {
    if (!channel.isReady()) break;
    if (i > 0 && gap) await sleep(gap);
    try {
      if (m.voucherId) {
        const file = await ensureVoucherPdf(m.voucherId);
        await channel.sendDocument(m.phone, readFileSync(file), path.basename(file), m.text);
      } else if (m.monthlyReportId) {
        const r = await prisma.monthlyReport.findUnique({ where: { id: m.monthlyReportId } });
        if (r?.pdfPath) await channel.sendDocument(m.phone, readFileSync(r.pdfPath), `report-${r.month}.pdf`, m.text);
        else await channel.sendText(m.phone, m.text);
      } else {
        await channel.sendText(m.phone, m.text);
      }
      await prisma.outboxMessage.update({ where: { id: m.id }, data: { status: "SENT", sentAt: new Date(), attempts: m.attempts + 1, lastError: null } });
      sent++;
    } catch (e) {
      const attempts = m.attempts + 1;
      const done = attempts >= MAX_ATTEMPTS;
      await prisma.outboxMessage.update({
        where: { id: m.id },
        data: {
          attempts,
          status: done ? "FAILED" : "PENDING",
          lastError: String((e as Error)?.message ?? e).slice(0, 500),
          nextAttemptAt: new Date(now.getTime() + RETRY_MINUTES[Math.min(attempts - 1, RETRY_MINUTES.length - 1)] * 60_000),
        },
      });
      failed++;
    }
  }
  return { sent, failed };
}
