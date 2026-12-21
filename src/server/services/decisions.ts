import type { Decision, DecisionScope } from "@prisma/client";
import { prisma } from "../db";
import { DomainError } from "../errors";
import { writeAudit } from "../audit";
import { assertCan, type Actor } from "../permissions";
import { notify } from "../notifications/notify";
import { listTailors } from "./users";

export async function issueDecision(
  actor: Actor,
  input: { title: string; body: string; scope: DecisionScope; userIds?: string[] },
): Promise<Decision> {
  assertCan(actor, "decision.issue");
  const title = (input.title ?? "").trim();
  const body = (input.body ?? "").trim();
  if (!title || !body) throw new DomainError("VALIDATION", "العنوان والنص مطلوبان");
  return prisma.$transaction(async (tx) => {
    let ids: string[];
    if (input.scope === "ALL") ids = (await listTailors(tx)).map((u) => u.id);
    else {
      const wanted = [...new Set(input.userIds ?? [])];
      ids = (await tx.user.findMany({ where: { id: { in: wanted }, active: true }, select: { id: true } })).map((u) => u.id);
      if (!ids.length) throw new DomainError("VALIDATION", "اختر خياطًا واحدًا على الأقل");
    }
    const d = await tx.decision.create({
      data: { title, body, scope: input.scope, issuedById: actor.id, recipients: { create: ids.map((userId) => ({ userId })) } },
    });
    await writeAudit(tx, { actorId: actor.id, action: "decision.issue", entity: "Decision", entityId: d.id, data: { title, scope: input.scope, recipients: ids.length } });
    await notify(tx, "decision.issued", { title, body, id: d.id }, { userIds: ids });
    return d;
  });
}

export async function listMyDecisions(actor: Actor) {
  const rows = await prisma.decisionRecipient.findMany({
    where: { userId: actor.id, decision: { archived: false } },
    include: { decision: true },
    orderBy: { decision: { createdAt: "desc" } },
  });
  return rows.map((r) => ({ ...r.decision, readAt: r.readAt }));
}

export async function markDecisionRead(actor: Actor, decisionId: string): Promise<void> {
  await prisma.decisionRecipient.updateMany({ where: { decisionId, userId: actor.id, readAt: null }, data: { readAt: new Date() } });
}

export async function listDecisions(actor: Actor, opts: { includeArchived?: boolean } = {}) {
  assertCan(actor, "decision.issue");
  const rows = await prisma.decision.findMany({
    where: opts.includeArchived ? {} : { archived: false },
    include: { recipients: true },
    orderBy: { createdAt: "desc" },
  });
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.flatMap((d) => d.recipients.map((r) => r.userId)))] } }, select: { id: true, name: true } });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return rows.map((d) => ({
    ...d,
    readCount: d.recipients.filter((r) => r.readAt).length,
    recipients: d.recipients.map((r) => ({ ...r, name: names.get(r.userId) ?? "" })),
  }));
}

export async function archiveDecision(actor: Actor, id: string): Promise<void> {
  assertCan(actor, "decision.issue");
  await prisma.$transaction(async (tx) => {
    await tx.decision.update({ where: { id }, data: { archived: true } });
    await writeAudit(tx, { actorId: actor.id, action: "decision.archive", entity: "Decision", entityId: id });
  });
}
