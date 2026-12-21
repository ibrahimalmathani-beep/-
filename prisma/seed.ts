import { PrismaClient } from "@prisma/client";
import { ALL_PERMISSIONS } from "../src/server/permissions";
import { normalizePhone } from "../src/lib/digits";
import { hashPassword } from "../src/server/auth/password";

const prisma = new PrismaClient();

async function main() {
  const admins = await prisma.user.count({ where: { active: true, permissions: { has: "users.manage" } } });
  if (admins > 0) return console.log("manager already exists — nothing to seed");
  const phone = normalizePhone(process.env.SEED_ADMIN_PHONE ?? "");
  const password = process.env.SEED_ADMIN_PASSWORD ?? "";
  if (!phone || password.length < 6) throw new Error("Set SEED_ADMIN_PHONE (Saudi mobile) and SEED_ADMIN_PASSWORD (6+ chars)");
  await prisma.user.create({
    data: {
      name: process.env.SEED_ADMIN_NAME || "المدير",
      phone,
      roleLabel: "MANAGER",
      permissions: [...ALL_PERMISSIONS],
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
    },
  });
  console.log(`seeded manager ${phone}`);
}

main().finally(() => prisma.$disconnect());
