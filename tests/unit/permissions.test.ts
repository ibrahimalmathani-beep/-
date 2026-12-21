import { expect, test } from "vitest";
import { ALL_PERMISSIONS, ROLE_TEMPLATES, assertCan, can } from "@/server/permissions";

test("14 permissions; manager template has all", () => {
  expect(ALL_PERMISSIONS).toHaveLength(14);
  expect(new Set(ROLE_TEMPLATES.MANAGER)).toEqual(new Set(ALL_PERMISSIONS));
  expect(ROLE_TEMPLATES.TAILOR).toEqual(["production.submit", "withdrawal.request"]);
});

test("assertCan throws FORBIDDEN when missing", () => {
  const a = { id: "1", name: "x", permissions: ["production.submit" as const] };
  expect(can(a, "production.submit")).toBe(true);
  expect(() => assertCan(a, "users.manage")).toThrow(expect.objectContaining({ code: "FORBIDDEN" }));
});
