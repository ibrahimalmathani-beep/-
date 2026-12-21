import type { RoleLabel, User } from "@prisma/client";
import { prisma } from "@/server/db";

let seq = 0;

export async function resetDb(): Promise<void> {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = rows.map((r) => `"${r.tablename}"`).join(", ");
  if (list) await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}

const TEMPLATE: Record<RoleLabel, string[]> = {
  TAILOR: ["production.submit", "withdrawal.request"],
  SUPERVISOR: ["production.review", "items.manage", "damage.record", "fine.record", "decision.issue", "withdrawal.approve"],
  MANAGER: [
    "production.submit", "production.review", "items.manage", "damage.record", "fine.record", "decision.issue",
    "withdrawal.request", "withdrawal.approve", "withdrawal.approve_overdraft", "settlement.perform",
    "vouchers.view_all", "reports.view", "users.manage", "settings.manage",
  ],
};

export async function makeUser(opts: { role?: RoleLabel; permissions?: string[]; name?: string; whatsappEnabled?: boolean } = {}): Promise<User> {
  seq += 1;
  const role = opts.role ?? "TAILOR";
  return prisma.user.create({
    data: {
      name: opts.name ?? `مستخدم ${seq}`,
      phone: `9665${String(10_000_000 + seq).padStart(8, "0")}`,
      passwordHash: "x",
      roleLabel: role,
      permissions: opts.permissions ?? TEMPLATE[role],
      mustChangePassword: false,
      whatsappEnabled: opts.whatsappEnabled ?? true,
    },
  });
}

export async function makeItem(name?: string, priceHalalas = 1500) {
  seq += 1;
  return prisma.item.create({ data: { name: name ?? `صنف ${seq}`, priceHalalas } });
}

export function actorOf(u: User) {
  return { id: u.id, name: u.name, permissions: u.permissions as never[] };
}

/** Give a tailor an approved production balance directly in the ledger. */
export async function credit(tailorId: string, pieces: number, unitHalalas: number, byId: string) {
  return prisma.ledgerEntry.create({
    data: { tailorId, type: "PRODUCTION", pieces, amountHalalas: pieces * unitHalalas, createdById: byId, itemName: "ثوب" },
  });
}
