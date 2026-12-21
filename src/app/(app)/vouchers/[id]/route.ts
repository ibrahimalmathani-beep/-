import { readFileSync } from "node:fs";
import { cookies } from "next/headers";
import { SESSION_COOKIE, getActorFromToken } from "@/server/auth/session";
import { ensureVoucherPdf, getVoucher, voucherFileName } from "@/server/services/vouchers";
import { DomainError } from "@/server/errors";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActorFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!actor) return new Response("غير مصرح", { status: 401 });
  try {
    const v = await getVoucher(actor, (await params).id);
    const file = await ensureVoucherPdf(v.id);
    const fresh = await getVoucher(actor, v.id);
    return new Response(readFileSync(file), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${voucherFileName(fresh)}"` },
    });
  } catch (e) {
    if (e instanceof DomainError) return new Response(e.code, { status: e.code === "NOT_FOUND" ? 404 : 403 });
    throw e;
  }
}
