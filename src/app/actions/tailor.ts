"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActor } from "@/server/auth/actor";
import { cancelProduction, submitProduction } from "@/server/services/production";
import { requestWithdrawal } from "@/server/services/withdrawals";
import { markNotificationsRead } from "@/server/notifications/notify";
import { updateUser } from "@/server/services/users";
import { run, str, type FormState } from "./form";

export async function submitProductionAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const kinds = f.getAll("item").map(String);
  const names = f.getAll("itemName").map(String);
  const qtys = f.getAll("qty").map(String);
  const res = await run(async () => {
    await submitProduction(actor, {
      dayKey: str(f, "dayKey") || undefined,
      note: str(f, "note"),
      lines: kinds.map((k, i) => (k === "__new" ? { itemName: names[i], qty: qtys[i] } : { itemId: k, qty: qtys[i] })),
    });
  });
  if (res?.error) return res;
  revalidatePath("/production");
  redirect("/production?sent=1");
}

export async function cancelProductionAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    await cancelProduction(actor, str(f, "id"));
    return "تم إلغاء التسجيل";
  });
  revalidatePath("/production");
  return r;
}

export async function requestWithdrawalAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    await requestWithdrawal(actor, { amount: str(f, "amount"), reason: str(f, "reason"), tailorId: str(f, "tailorId") || undefined });
    return "تم إرسال طلبك، وسيصلك إشعار بالقرار.";
  });
  revalidatePath("/withdrawals");
  // A tailor's page switches to the "pending request" view after success, so carry the confirmation in the URL.
  if (r?.ok && !str(f, "tailorId")) redirect("/withdrawals/new?sent=1");
  return r;
}

export async function markAllReadAction(): Promise<void> {
  const actor = await getActor();
  await markNotificationsRead(actor, "all");
  revalidatePath("/", "layout");
}

export async function toggleWhatsappAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  return run(async () => {
    const on = str(f, "whatsapp") === "on";
    await updateUser(actor, actor.id, { whatsappEnabled: on });
    revalidatePath("/profile");
    return on ? "ستصلك الإشعارات على الواتساب" : "أوقفنا إشعارات الواتساب. ستبقى الإشعارات داخل النظام.";
  });
}
