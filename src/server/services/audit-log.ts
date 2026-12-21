import { prisma } from "../db";
import { assertCan, type Actor } from "../permissions";

/** The audit trail for the manager: newest first, optional filters; `day` is a Riyadh YYYY-MM-DD. */
export async function listAudit(actor: Actor, f: { actorId?: string; entity?: string; day?: string; take?: number }) {
  assertCan(actor, "users.manage");
  let createdAt: { gte: Date; lt: Date } | undefined;
  if (f.day && /^\d{4}-\d{2}-\d{2}$/.test(f.day)) {
    const start = new Date(Date.parse(`${f.day}T00:00:00Z`) - 3 * 3600_000);
    createdAt = { gte: start, lt: new Date(start.getTime() + 24 * 3600_000) };
  }
  const rows = await prisma.auditLog.findMany({
    where: { actorId: f.actorId || undefined, entity: f.entity || undefined, createdAt },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: f.take ?? 200,
  });
  const ids = [...new Set(rows.map((r) => r.actorId).filter((x): x is string => !!x))];
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return rows.map((r) => ({ ...r, actorName: r.actorId ? (names.get(r.actorId) ?? "") : "النظام" }));
}
