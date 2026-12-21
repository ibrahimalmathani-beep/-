import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { writeAudit } from "../audit";
import { assertCan, type Actor } from "../permissions";

export const SETTING_DEFAULTS: { monthlyReportAutoSend: boolean } = { monthlyReportAutoSend: true };
export type SettingKey = keyof typeof SETTING_DEFAULTS;

export async function getSetting<K extends SettingKey>(key: K): Promise<(typeof SETTING_DEFAULTS)[K]> {
  const row = await prisma.setting.findUnique({ where: { key } });
  return (row?.value ?? SETTING_DEFAULTS[key]) as (typeof SETTING_DEFAULTS)[K];
}

export async function setSetting<K extends SettingKey>(actor: Actor, key: K, value: (typeof SETTING_DEFAULTS)[K]): Promise<void> {
  assertCan(actor, "settings.manage");
  await prisma.$transaction(async (tx) => {
    await tx.setting.upsert({ where: { key }, create: { key, value: value as Prisma.InputJsonValue }, update: { value: value as Prisma.InputJsonValue } });
    await writeAudit(tx, { actorId: actor.id, action: "setting.update", entity: "Setting", entityId: key, data: { value } });
  });
}
