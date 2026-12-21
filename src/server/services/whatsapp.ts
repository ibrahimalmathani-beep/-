import { prisma } from "../db";
import { writeAudit } from "../audit";
import { assertCan, type Actor } from "../permissions";
import { notify } from "../notifications/notify";

export type WaStatus = "connecting" | "qr" | "open" | "closed" | "logged_out" | "relink_requested";

/** Persist the worker's connection state; alert admins (in-app) when an open connection drops. */
export async function recordConnectionState(status: WaStatus, qr?: string | null): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const prev = await tx.whatsAppState.findUnique({ where: { id: 1 } });
    await tx.whatsAppState.upsert({
      where: { id: 1 },
      create: { id: 1, status, qr: status === "qr" ? qr ?? null : null },
      update: { status, qr: status === "qr" ? qr ?? null : null },
    });
    if (prev?.status === "open" && (status === "closed" || status === "logged_out")) {
      await notify(tx, "whatsapp.disconnected", {}, { permission: "settings.manage" });
    }
  });
}

export async function getWhatsAppState(actor: Actor) {
  assertCan(actor, "settings.manage");
  const s = await prisma.whatsAppState.findUnique({ where: { id: 1 } });
  const [pending, failed] = await Promise.all([
    prisma.outboxMessage.count({ where: { status: "PENDING" } }),
    prisma.outboxMessage.count({ where: { status: "FAILED" } }),
  ]);
  return { status: (s?.status ?? "closed") as WaStatus, qr: s?.qr ?? null, updatedAt: s?.updatedAt ?? null, pending, failed };
}

/** Readable by the worker without an actor. */
export async function readStateRaw() {
  return prisma.whatsAppState.findUnique({ where: { id: 1 } });
}

export async function requestRelink(actor: Actor): Promise<void> {
  assertCan(actor, "settings.manage");
  await prisma.$transaction(async (tx) => {
    await tx.whatsAppAuth.deleteMany({});
    await tx.whatsAppState.upsert({ where: { id: 1 }, create: { id: 1, status: "relink_requested" }, update: { status: "relink_requested", qr: null } });
    await writeAudit(tx, { actorId: actor.id, action: "whatsapp.relink", entity: "WhatsAppState", entityId: "1" });
  });
}

export async function retryFailedMessages(actor: Actor): Promise<number> {
  assertCan(actor, "settings.manage");
  const r = await prisma.outboxMessage.updateMany({ where: { status: "FAILED" }, data: { status: "PENDING", attempts: 0, nextAttemptAt: new Date() } });
  return r.count;
}
