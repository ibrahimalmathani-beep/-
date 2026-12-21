import { beforeEach, describe, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { changeOwnPassword, createUser, resetPassword, updateUser, usersWithPermission } from "@/server/services/users";
import { getActorFromToken, login, logout } from "@/server/auth/session";
import { actorOf, makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

describe("createUser", () => {
  test("requires users.manage", async () => {
    const sup = await makeUser({ role: "SUPERVISOR" });
    await expect(createUser(actorOf(sup), { name: "أحمد", phone: "0551234567", roleLabel: "TAILOR", tempPassword: "123456" }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  test("normalizes phone, applies template, writes audit", async () => {
    const mgr = await makeUser({ role: "MANAGER" });
    const u = await createUser(actorOf(mgr), { name: "أحمد", phone: "٠٥٥١٢٣٤٥٦٧", roleLabel: "TAILOR", tempPassword: "123456" });
    expect(u.phone).toBe("966551234567");
    expect(u.permissions).toEqual(["production.submit", "withdrawal.request"]);
    expect(u.mustChangePassword).toBe(true);
    expect(await prisma.auditLog.count({ where: { entityId: u.id } })).toBe(1);
  });

  test("rejects duplicate and invalid phones", async () => {
    const mgr = await makeUser({ role: "MANAGER" });
    const input = { name: "أحمد", phone: "0551234567", roleLabel: "TAILOR" as const, tempPassword: "123456" };
    await createUser(actorOf(mgr), input);
    await expect(createUser(actorOf(mgr), { ...input, phone: "+966551234567" })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(createUser(actorOf(mgr), { ...input, phone: "123" })).rejects.toMatchObject({ code: "VALIDATION" });
  });

  test("rejects unknown permission strings", async () => {
    const mgr = await makeUser({ role: "MANAGER" });
    await expect(createUser(actorOf(mgr), { name: "x", phone: "0551234567", roleLabel: "TAILOR", tempPassword: "123456", permissions: ["hack" as never] }))
      .rejects.toMatchObject({ code: "VALIDATION" });
  });
});

describe("last admin protection", () => {
  test("cannot remove users.manage from the last holder", async () => {
    const mgr = await makeUser({ role: "MANAGER" });
    await expect(updateUser(actorOf(mgr), mgr.id, { permissions: ["reports.view"] })).rejects.toMatchObject({ code: "LAST_ADMIN" });
    await expect(updateUser(actorOf(mgr), mgr.id, { active: false })).rejects.toMatchObject({ code: "LAST_ADMIN" });
  });

  test("allowed when another active manager exists", async () => {
    const m1 = await makeUser({ role: "MANAGER" });
    await makeUser({ role: "MANAGER" });
    const u = await updateUser(actorOf(m1), m1.id, { permissions: ["reports.view"] });
    expect(u.permissions).toEqual(["reports.view"]);
  });
});

describe("auth", () => {
  test("login with any phone format, logout invalidates", async () => {
    const mgr = await makeUser({ role: "MANAGER" });
    await createUser(actorOf(mgr), { name: "أحمد", phone: "0551234567", roleLabel: "TAILOR", tempPassword: "secret1" });
    const { token, user } = await login("+966 55 123 4567", "secret1");
    expect(user.name).toBe("أحمد");
    const actor = await getActorFromToken(token);
    expect(actor?.permissions).toContain("production.submit");
    await logout(token);
    expect(await getActorFromToken(token)).toBeNull();
  });

  test("wrong password or inactive user → INVALID_CREDENTIALS", async () => {
    const mgr = await makeUser({ role: "MANAGER" });
    const u = await createUser(actorOf(mgr), { name: "أحمد", phone: "0551234567", roleLabel: "TAILOR", tempPassword: "secret1" });
    await expect(login("0551234567", "nope")).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    await updateUser(actorOf(mgr), u.id, { active: false });
    await expect(login("0551234567", "secret1")).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  });

  test("deactivated user's existing session stops working", async () => {
    const mgr = await makeUser({ role: "MANAGER" });
    const u = await createUser(actorOf(mgr), { name: "أحمد", phone: "0551234567", roleLabel: "TAILOR", tempPassword: "secret1" });
    const { token } = await login("0551234567", "secret1");
    await updateUser(actorOf(mgr), u.id, { active: false });
    expect(await getActorFromToken(token)).toBeNull();
  });

  test("password reset and change", async () => {
    const mgr = await makeUser({ role: "MANAGER" });
    const u = await createUser(actorOf(mgr), { name: "أحمد", phone: "0551234567", roleLabel: "TAILOR", tempPassword: "secret1" });
    await changeOwnPassword(u.id, "secret1", "newpass1");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).mustChangePassword).toBe(false);
    await expect(changeOwnPassword(u.id, "wrong", "x123456")).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    await resetPassword(actorOf(mgr), u.id, "temp999");
    await login("0551234567", "temp999");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).mustChangePassword).toBe(true);
  });
});

test("usersWithPermission returns active holders only", async () => {
  const s1 = await makeUser({ role: "SUPERVISOR" });
  const s2 = await makeUser({ role: "SUPERVISOR" });
  await makeUser({ role: "TAILOR" });
  await prisma.user.update({ where: { id: s2.id }, data: { active: false } });
  const ids = (await usersWithPermission("production.review")).map((u) => u.id);
  expect(ids).toEqual([s1.id]);
});
