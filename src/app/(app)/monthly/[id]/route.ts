import { readFileSync, existsSync } from "node:fs";
import { cookies } from "next/headers";
import { SESSION_COOKIE, getActorFromToken } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { can } from "@/server/permissions";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActorFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!actor) return new Response("غير مصرح", { status: 401 });
  const r = await prisma.monthlyReport.findUnique({ where: { id: (await params).id } });
  if (!r || !r.pdfPath || !existsSync(r.pdfPath)) return new Response("غير موجود", { status: 404 });
  if (r.tailorId !== actor.id && !can(actor, "reports.view")) return new Response("ممنوع", { status: 403 });
  return new Response(readFileSync(r.pdfPath), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="report-${r.month}.pdf"` },
  });
}
