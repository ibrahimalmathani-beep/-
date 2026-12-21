import type { Notification } from "@prisma/client";
import { prisma, type Db } from "../db";
import type { Actor, Permission } from "../permissions";
import { render, type NotificationData, type NotificationEvent } from "./templates";

export type { NotificationEvent } from "./templates";

const IN_APP_ONLY: NotificationEvent[] = ["whatsapp.disconnected"];

export async function notify(
  tx: Db,
  event: NotificationEvent,
  data: NotificationData,
  recipients: { userIds?: string[]; permission?: Permission; excludeUserIds?: string[] },
  attach: { voucherId?: string; monthlyReportId?: string } = {},
): Promise<void> {
  const ids = new Set(recipients.userIds ?? []);
  if (recipients.permission) {
    const holders = await tx.user.findMany({ where: { active: true, permissions: { has: recipients.permission } }, select: { id: true } });
    holders.forEach((h) => ids.add(h.id));
  }
  for (const x of recipients.excludeUserIds ?? []) ids.delete(x);
  if (!ids.size) return;
  const users = await tx.user.findMany({ where: { id: { in: [...ids] }, active: true } });
  const r = render(event, data);
  const appUrl = process.env.APP_URL ?? "";
  for (const u of users) {
    await tx.notification.create({ data: { userId: u.id, event, title: r.title, body: r.body, link: r.link } });
    if (u.whatsappEnabled && !IN_APP_ONLY.includes(event)) {
      const text = [`*${r.title}*`, r.body, r.link && appUrl ? appUrl + r.link : ""].filter(Boolean).join("\n");
      await tx.outboxMessage.create({ data: { userId: u.id, phone: u.phone, text, voucherId: attach.voucherId, monthlyReportId: attach.monthlyReportId } });
    }
  }
}

export async function listNotifications(actor: Actor, opts: { unreadOnly?: boolean; take?: number } = {}): Promise<Notification[]> {
  return prisma.notification.findMany({
    where: { userId: actor.id, ...(opts.unreadOnly ? { readAt: null } : {}) },
    orderBy: { createdAt: "desc" },
    take: opts.take ?? 100,
  });
}

export async function unreadCount(actor: Actor): Promise<number> {
  return prisma.notification.count({ where: { userId: actor.id, readAt: null } });
}

export async function markNotificationsRead(actor: Actor, ids: string[] | "all"): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId: actor.id, readAt: null, ...(ids === "all" ? {} : { id: { in: ids } }) },
    data: { readAt: new Date() },
  });
}
