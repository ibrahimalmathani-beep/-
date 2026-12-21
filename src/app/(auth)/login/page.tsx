import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { loginAction } from "@/app/actions/auth";
import { SESSION_COOKIE, getActorFromToken } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getActorFromToken((await cookies()).get(SESSION_COOKIE)?.value)) redirect("/home");
  return (
    <>
      <h1 className="mb-5 text-xl font-bold text-indigo-brand">تسجيل الدخول</h1>
      <ActionForm action={loginAction}>
        <Field label="رقم الجوال" name="phone" type="tel" inputMode="tel" autoComplete="username" placeholder="05XXXXXXXX" required />
        <Field label="كلمة المرور" name="password" type="password" autoComplete="current-password" required />
        <SubmitButton className="w-full">دخول</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-sm text-stone-500">نسيت كلمة المرور؟ تواصل مع المدير ليعيّن لك كلمة مؤقتة.</p>
    </>
  );
}
