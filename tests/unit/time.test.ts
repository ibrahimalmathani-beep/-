import { expect, test } from "vitest";
import { isWithinLastDays, riyadhDayKey, riyadhMonthKey, riyadhMonthRange } from "@/lib/time";

test("Riyadh day/month keys cross UTC midnight", () => {
  expect(riyadhDayKey(new Date("2026-11-30T21:30:00Z"))).toBe("2026-12-01");
  expect(riyadhMonthKey(new Date("2026-11-30T21:30:00Z"))).toBe("2026-12");
  expect(riyadhDayKey(new Date("2026-11-30T20:59:59Z"))).toBe("2026-11-30");
});

test("riyadhMonthRange", () => {
  expect(riyadhMonthRange("2026-12")).toEqual({
    start: new Date("2026-11-30T21:00:00Z"),
    end: new Date("2026-12-31T21:00:00Z"),
  });
});

test("isWithinLastDays", () => {
  const now = new Date("2026-12-21T10:00:00Z");
  expect(isWithinLastDays("2026-12-21", 3, now)).toBe(true);
  expect(isWithinLastDays("2026-12-18", 3, now)).toBe(true);
  expect(isWithinLastDays("2026-12-17", 3, now)).toBe(false);
  expect(isWithinLastDays("2026-12-22", 3, now)).toBe(false);
  expect(isWithinLastDays("bad", 3, now)).toBe(false);
});
