import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { archiveDecision, issueDecision, listDecisions, listMyDecisions, markDecisionRead } from "@/server/services/decisions";
import { actorOf, makeUser, resetDb } from "../helpers/db";

beforeEach(resetDb);

test("ALL reaches current tailors only, not supervisors or later tailors", async () => {
  const [a, b, c] = [await makeUser(), await makeUser(), await makeUser()];
  const s = await makeUser({ role: "SUPERVISOR" });
  const d = await issueDecision(actorOf(s), { title: "الدوام", body: "يبدأ الدوام 8 صباحًا", scope: "ALL" });
  const late = await makeUser();
  for (const u of [a, b, c]) expect((await listMyDecisions(actorOf(u))).map((x) => x.id)).toEqual([d.id]);
  expect(await listMyDecisions(actorOf(s))).toHaveLength(0);
  expect(await listMyDecisions(actorOf(late))).toHaveLength(0);
  expect(await prisma.notification.count({ where: { event: "decision.issued" } })).toBe(3);
});

test("SPECIFIC needs recipients and reaches only them", async () => {
  const [a, b] = [await makeUser(), await makeUser()];
  const s = await makeUser({ role: "SUPERVISOR" });
  await expect(issueDecision(actorOf(s), { title: "x", body: "y", scope: "SPECIFIC", userIds: [] })).rejects.toMatchObject({ code: "VALIDATION" });
  await issueDecision(actorOf(s), { title: "تنبيه", body: "نص", scope: "SPECIFIC", userIds: [a.id] });
  expect(await listMyDecisions(actorOf(a))).toHaveLength(1);
  expect(await listMyDecisions(actorOf(b))).toHaveLength(0);
});

test("read tracked once; archive hides but keeps", async () => {
  const a = await makeUser();
  const s = await makeUser({ role: "SUPERVISOR" });
  await expect(issueDecision(actorOf(a), { title: "x", body: "y", scope: "ALL" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  const d = await issueDecision(actorOf(s), { title: "قرار", body: "نص", scope: "ALL" });
  await markDecisionRead(actorOf(a), d.id);
  const first = (await prisma.decisionRecipient.findFirstOrThrow()).readAt;
  await new Promise((r) => setTimeout(r, 10));
  await markDecisionRead(actorOf(a), d.id);
  expect((await prisma.decisionRecipient.findFirstOrThrow()).readAt).toEqual(first);
  const list = await listDecisions(actorOf(s));
  expect(list[0].readCount).toBe(1);
  await archiveDecision(actorOf(s), d.id);
  expect(await listMyDecisions(actorOf(a))).toHaveLength(0);
  expect(await prisma.decision.count()).toBe(1);
});
