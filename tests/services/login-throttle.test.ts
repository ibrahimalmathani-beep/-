import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import { login, resetLoginThrottle } from "@/server/auth/session";
import { resetDb } from "../helpers/db";

beforeEach(async () => {
  await resetDb();
  resetLoginThrottle();
  await prisma.user.create({ data: { name: "أحمد", phone: "966551234567", roleLabel: "TAILOR", permissions: [], passwordHash: await hashPassword("right1") } });
});

test("5 wrong passwords lock the number for 15 minutes, even with the right password; other numbers unaffected", async () => {
  for (let i = 0; i < 5; i++) await expect(login("0551234567", "wrong!")).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  await expect(login("٠٥٥١٢٣٤٥٦٧", "right1")).rejects.toMatchObject({ code: "TOO_MANY_ATTEMPTS" });
  await expect(login("0559999999", "x")).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  const later = Date.now() + 15 * 60_000 + 1;
  expect((await login("0551234567", "right1", later)).user.phone).toBe("966551234567");
});

test("a successful login clears earlier failures", async () => {
  for (let i = 0; i < 4; i++) await expect(login("0551234567", "wrong!")).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  await login("0551234567", "right1");
  for (let i = 0; i < 4; i++) await expect(login("0551234567", "wrong!")).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  expect((await login("0551234567", "right1")).user).toBeTruthy();
});
