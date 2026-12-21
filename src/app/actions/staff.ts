"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActor } from "@/server/auth/actor";
import { reviewProduction } from "@/server/services/production";
import { createItem, updateItem } from "@/server/services/items";
import { recordDamage, recordFine } from "@/server/services/deductions";
import { decideWithdrawal } from "@/server/services/withdrawals";
import { archiveDecision, issueDecision } from "@/server/services/decisions";
import { reverseEntry } from "@/server/services/ledger";
import { settle } from "@/server/services/settlement";
import { DomainError } from "@/server/errors";
import { normalizeDigits } from "@/lib/digits";
import { parseSar } from "@/lib/money";
import { run, str, type FormState } from "./form";

/** Whole number ≥ 0 (zero allowed, e.g. "approve none of this line"); NaN when not a number so the service rejects it. */
const wholeOrNaN = (v: string) => (/^\d+$/.test(normalizeDigits(v).trim()) ? Number(normalizeDigits(v).trim()) : NaN);
const sarOrZero = (v: string) => parseSar(v) ?? 0;
const sarRequired = (v: string, what: string) => {
  const h = parseSar(v);
  if (!h || h <= 0) throw new DomainError("VALIDATION", `${what} غير صحيح`);
  return h;
};

export async function reviewAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const entryId = str(f, "entryId");
  const res = await run(async () => {
    const lines = f.getAll("lineId").map(String).map((id) => ({
      lineId: id,
      qtyApproved: wholeOrNaN(str(f, `qty_${id}`)),
      unitPriceHalalas: sarOrZero(str(f, `price_${id}`)),
      addToCatalog: f.get(`add_${id}`) === "on",
    }));
    await reviewProduction(actor, entryId, { action: "approve", lines, reason: str(f, "reason") });
  });
  if (res?.error) return res;
  revalidatePath("/review");
  redirect("/review?done=1");
}

export async function rejectProductionAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const res = await run(async () => {
    await reviewProduction(actor, str(f, "entryId"), { action: "reject", reason: str(f, "reason") });
  });
  if (res?.error) return res;
  revalidatePath("/review");
  redirect("/review?done=1");
}

export async function createItemAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    const it = await createItem(actor, { name: str(f, "name"), priceHalalas: sarRequired(str(f, "price"), "السعر") });
    return `أُضيف الصنف «${it.name}»`;
  });
  revalidatePath("/items");
  return r;
}

export async function updateItemAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    await updateItem(actor, str(f, "id"), {
      name: str(f, "name") || undefined,
      priceHalalas: sarRequired(str(f, "price"), "السعر"),
      active: f.get("active") === "on",
    });
    return "تم حفظ الصنف";
  });
  revalidatePath("/items");
  return r;
}

export async function recordFineAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    const { voucher } = await recordFine(actor, {
      tailorId: str(f, "tailorId"),
      amountHalalas: sarRequired(str(f, "amount"), "مبلغ الغرامة"),
      reason: str(f, "reason"),
    });
    return `سُجّلت الغرامة وصدر السند ${voucher.number}`;
  });
  revalidatePath("/tailors");
  return r;
}

export async function recordDamageAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    const price = str(f, "price");
    const { voucher } = await recordDamage(actor, {
      tailorId: str(f, "tailorId"),
      itemId: str(f, "itemId"),
      qty: str(f, "qty"),
      unitPriceHalalas: price ? sarRequired(price, "سعر القطعة") : undefined,
      note: str(f, "note"),
    });
    return `سُجّل التالف وصدر السند ${voucher.number}`;
  });
  revalidatePath("/tailors");
  return r;
}

export async function decideWithdrawalAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const action = str(f, "decision") === "reject" ? "reject" : "approve";
  const res = await run(async () => {
    await decideWithdrawal(actor, str(f, "id"), { action, note: str(f, "note") });
  });
  if (res?.error) return res;
  revalidatePath("/withdrawals");
  redirect(`/withdrawals?done=${action}`);
}

export async function issueDecisionAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const scope = str(f, "scope") === "SPECIFIC" ? "SPECIFIC" : "ALL";
  const r = await run(async () => {
    await issueDecision(actor, { title: str(f, "title"), body: str(f, "body"), scope, userIds: f.getAll("userIds").map(String) });
    return "صدر القرار ووصل للمعنيين";
  });
  revalidatePath("/decisions/manage");
  return r;
}

export async function archiveDecisionAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    await archiveDecision(actor, str(f, "id"));
    return "أُرشف القرار";
  });
  revalidatePath("/decisions/manage");
  return r;
}

export async function reverseEntryAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    await reverseEntry(actor, str(f, "entryId"), str(f, "reason"));
    return "أُلغيت الحركة بحركة عكسية";
  });
  revalidatePath(`/tailors/${str(f, "tailorId")}`);
  return r;
}

export async function settleAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const tailorId = str(f, "tailorId");
  const res = await run(async () => {
    await settle(actor, tailorId, str(f, "note"));
  });
  if (res?.error) return res;
  revalidatePath(`/tailors/${tailorId}`);
  redirect(`/tailors/${tailorId}?settled=1`);
}
