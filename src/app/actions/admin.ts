"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { RoleLabel } from "@prisma/client";
import { getActor } from "@/server/auth/actor";
import { ROLE_TEMPLATES, isPermission } from "@/server/permissions";
import { createUser, resetPassword, updateUser } from "@/server/services/users";
import { requestRelink, retryFailedMessages } from "@/server/services/whatsapp";
import { setSetting } from "@/server/services/settings";
import { generateMonthlyReport, runMonthlyReports } from "@/server/services/reports";
import { DomainError } from "@/server/errors";
import { run, str, type FormState } from "./form";

const role = (v: string): RoleLabel => (v === "MANAGER" || v === "SUPERVISOR" ? v : "TAILOR");
const month = (v: string) => {
  if (!/^\d{4}-\d{2}$/.test(v)) throw new DomainError("VALIDATION", "اختر الشهر");
  return v;
};

export async function createUserAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  let id = "";
  const res = await run(async () => {
    id = (await createUser(actor, { name: str(f, "name"), phone: str(f, "phone"), roleLabel: role(str(f, "roleLabel")), tempPassword: str(f, "tempPassword") })).id;
  });
  if (res?.error) return res;
  revalidatePath("/users");
  redirect(`/users/${id}?created=1`);
}

export async function updateProfileAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    await updateUser(actor, str(f, "id"), { name: str(f, "name"), phone: str(f, "phone"), roleLabel: role(str(f, "roleLabel")) });
    return "تم حفظ البيانات";
  });
  revalidatePath(`/users/${str(f, "id")}`);
  return r;
}

export async function updatePermissionsAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const template = str(f, "template");
  const permissions = template ? ROLE_TEMPLATES[role(template)] : f.getAll("permissions").map(String).filter(isPermission);
  const r = await run(async () => {
    await updateUser(actor, str(f, "id"), { permissions });
    return template ? "طُبّق القالب وتم حفظ الصلاحيات" : "تم حفظ الصلاحيات";
  });
  revalidatePath(`/users/${str(f, "id")}`);
  return r;
}

export async function setActiveAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const active = str(f, "active") === "1";
  const r = await run(async () => {
    await updateUser(actor, str(f, "id"), { active });
    return active ? "تم تفعيل الحساب" : "تم إيقاف الحساب وتسجيل خروجه من كل الأجهزة";
  });
  revalidatePath(`/users/${str(f, "id")}`);
  return r;
}

export async function resetPasswordAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  return run(async () => {
    await resetPassword(actor, str(f, "id"), str(f, "tempPassword"));
    return "تم تعيين كلمة مرور مؤقتة. سيُطلب منه تغييرها عند الدخول.";
  });
}

export async function relinkWhatsappAction(): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    await requestRelink(actor);
    return "طُلب ربط جديد. سيظهر رمز QR خلال ثوانٍ.";
  });
  revalidatePath("/settings");
  return r;
}

export async function retryFailedAction(): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => `أُعيدت ${await retryFailedMessages(actor)} رسالة للإرسال`);
  revalidatePath("/settings");
  return r;
}

export async function setAutoSendAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    await setSetting(actor, "monthlyReportAutoSend", f.get("monthlyReportAutoSend") === "on");
    return "تم حفظ الإعداد";
  });
  revalidatePath("/settings");
  return r;
}

export async function runMonthlyAction(_: FormState, f: FormData): Promise<FormState> {
  const actor = await getActor();
  const r = await run(async () => {
    const m = month(str(f, "month"));
    const tailorId = str(f, "tailorId");
    if (tailorId) {
      if (!actor.permissions.includes("reports.view")) throw new DomainError("FORBIDDEN");
      await generateMonthlyReport(tailorId, m, { send: true });
      return "صدر التقرير وأُرسل للخياط";
    }
    const n = await runMonthlyReports(m, { manual: true, actor });
    return `صدرت تقارير ${n} خياط وأُرسلت`;
  });
  revalidatePath("/reports");
  return r;
}
