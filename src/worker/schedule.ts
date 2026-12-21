import cron from "node-cron";
import { runMonthlyReports } from "@/server/services/reports";
import { previousMonthKey } from "@/lib/time";

/** 08:00 Riyadh on the 1st of each month → previous month's reports. */
export function scheduleMonthlyReports(log: (m: string) => void = console.log) {
  return cron.schedule("0 8 1 * *", async () => {
    const month = previousMonthKey();
    try {
      const n = await runMonthlyReports(month);
      log(`monthly reports ${month}: ${n}`);
    } catch (e) {
      log(`monthly reports ${month} failed: ${(e as Error).message}`);
    }
  }, { timezone: "Asia/Riyadh" });
}
