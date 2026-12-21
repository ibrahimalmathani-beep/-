import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { ALL_PERMISSIONS } from "../src/server/permissions";

export const USERS = {
  tailor: { phone: "966551234567", input: "٠٥٥١٢٣٤٥٦٧", password: "123456", name: "أحمد الخياط" },
  supervisor: { phone: "966552222222", input: "0552222222", password: "sup123", name: "سالم المشرف" },
  manager: { phone: "966553333333", input: "0553333333", password: "mgr123", name: "المدير العام" },
};

/** Wipe the e2e DB and create the three standard users + one item. */
export async function reseed(opts: { tailorMustChange?: boolean } = {}) {
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`;
    await prisma.$executeRawUnsafe(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
    const mk = async (u: (typeof USERS)["tailor"], roleLabel: "TAILOR" | "SUPERVISOR" | "MANAGER", permissions: string[], mustChangePassword = false) =>
      prisma.user.create({ data: { name: u.name, phone: u.phone, roleLabel, permissions, passwordHash: await bcrypt.hash(u.password, 4), mustChangePassword } });
    const tailor = await mk(USERS.tailor, "TAILOR", ["production.submit", "withdrawal.request"], opts.tailorMustChange ?? false);
    const supervisor = await mk(USERS.supervisor, "SUPERVISOR", ["production.review", "items.manage", "damage.record", "fine.record", "decision.issue", "withdrawal.approve"]);
    const manager = await mk(USERS.manager, "MANAGER", [...ALL_PERMISSIONS]);
    const item = await prisma.item.create({ data: { name: "ثوب", priceHalalas: 1500 } });
    return { tailor, supervisor, manager, item };
  } finally {
    await prisma.$disconnect();
  }
}

export async function withDb<T>(fn: (p: PrismaClient) => Promise<T>): Promise<T> {
  const prisma = new PrismaClient();
  try { return await fn(prisma); } finally { await prisma.$disconnect(); }
}
