import { cookies } from "next/headers";
import { SESSION_COOKIE, getActorFromToken } from "@/server/auth/session";
import { exportStatementXlsx } from "@/server/services/reports";
import { DomainError } from "@/server/errors";

export async function GET(req: Request) {
  const actor = await getActorFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!actor) return new Response("غير مصرح", { status: 401 });
  const u = new URL(req.url);
  const tailorId = u.searchParams.get("tailor") || actor.id;
  try {
    const buf = await exportStatementXlsx(actor, tailorId, { sinceLastSettlement: !u.searchParams.get("all") });
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="statement.xlsx"`,
      },
    });
  } catch (e) {
    if (e instanceof DomainError) return new Response(e.code, { status: 403 });
    throw e;
  }
}
