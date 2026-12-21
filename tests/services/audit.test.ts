import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { listAudit } from "@/server/services/audit-log";
import { updateUser } from "@/server/services/users";
import { actorOf, makeItem, makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

test("listAudit: users.manage only; newest first; filters by actor, entity and Riyadh day; joins actor names", async () => {
  const m = await makeUser({ role: "MANAGER", name: "المدير" });
  const s = await makeUser({ role: "SUPERVISOR", name: "سالم" });
  await expect(listAudit(actorOf(s), {})).rejects.toMatchObject({ code: "FORBIDDEN" });

  await makeItem("ثوب");
  await updateUser(actorOf(m), s.id, { permissions: ["production.review"] });
  await prisma.auditLog.create({ data: { actorId: s.id, action: "item.create", entity: "Item", entityId: "x", data: {}, createdAt: new Date("2026-11-30T21:30:00Z") } });

  const all = await listAudit(actorOf(m), {});
  expect(all[0]).toMatchObject({ action: "user.update", actorName: "المدير" });
  expect((await listAudit(actorOf(m), { entity: "User" })).map((r) => r.action)).toEqual(["user.update"]);
  expect((await listAudit(actorOf(m), { actorId: s.id })).map((r) => r.action)).toEqual(["item.create"]);
  // 2026-11-30T21:30Z is 2026-12-01 in Riyadh
  expect((await listAudit(actorOf(m), { day: "2026-12-01" })).map((r) => r.entityId)).toEqual(["x"]);
  expect(await listAudit(actorOf(m), { day: "2026-11-30" })).toEqual([]);
});
