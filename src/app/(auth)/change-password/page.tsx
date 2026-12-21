import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { changePasswordAction } from "@/app/actions/auth";
import { getActor } from "@/server/auth/actor";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const actor = await getActor({ allowPasswordChange: true });
  return (
    <>
      <h1 className="mb-2 text-xl font-bold text-indigo-brand">اختر كلمة مرور جديدة</h1>
      <p className="mb-5 text-stone-600">
        {actor.mustChangePassword ? `أهلًا ${actor.name}. كلمة المرور الحالية مؤقتة، اختر كلمة خاصة بك.` : "غيّر كلمة المرور الخاصة بك."}
      </p>
      <ActionForm action={changePasswordAction}>
        <Field label="كلمة المرور الحالية" name="current" type="password" autoComplete="current-password" required />
        <Field label="كلمة المرور الجديدة" name="next" type="password" autoComplete="new-password" minLength={6} hint="6 أحرف أو أرقام على الأقل" required />
        <Field label="تأكيد كلمة المرور الجديدة" name="confirm" type="password" autoComplete="new-password" minLength={6} required />
        <SubmitButton className="w-full">حفظ كلمة المرور</SubmitButton>
      </ActionForm>
    </>
  );
}
