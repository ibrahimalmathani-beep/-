import type { Prisma } from "@prisma/client";
import type { Db } from "./db";

export async function writeAudit(
  tx: Db,
  a: { actorId: string | null; action: string; entity: string; entityId: string; data?: unknown },
): Promise<void> {
  await tx.auditLog.create({
    data: {
      actorId: a.actorId,
      action: a.action,
      entity: a.entity,
      entityId: a.entityId,
      data: (a.data ?? {}) as Prisma.InputJsonValue,
    },
  });
}
