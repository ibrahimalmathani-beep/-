import { cookies } from "next/headers";
import { SESSION_COOKIE, getActorFromToken } from "@/server/auth/session";
import { exportMonthlySummaryXlsx } from "@/server/services/reports";
import { DomainError } from "@/server/errors";

export async function GET(req: Request) {
  const actor = await getActorFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!actor) return new Response("غير مصرح", { status: 401 });
  const month = new URL(req.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-\d{2}$/.test(month)) return new Response("month=YYYY-MM", { status: 400 });
  try {
    const buf = await exportMonthlySummaryXlsx(actor, month);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="sahab-${month}.xlsx"`,
      },
    });
  } catch (e) {
    if (e instanceof DomainError) return new Response(e.code, { status: 403 });
    throw e;
  }
}
