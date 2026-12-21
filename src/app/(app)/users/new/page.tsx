import { getActor } from "@/server/auth/actor";
import { ROLE_LABELS, assertCan } from "@/server/permissions";
import { createUserAction } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Field, Page, Section, Select } from "@/components/ui";

export default async function NewUser() {
  const actor = await getActor();
  assertCan(actor, "users.manage");
  return (
    <Page title="إضافة مستخدم" back="/users">
      <Section>
        <ActionForm action={createUserAction}>
          <Field label="الاسم" name="name" required />
          <Field label="رقم الجوال" name="phone" inputMode="tel" placeholder="05XXXXXXXX" required hint="يُستخدم للدخول ولإشعارات الواتساب" />
          <Select label="الدور" name="roleLabel" defaultValue="TAILOR">
            {(["TAILOR", "SUPERVISOR", "MANAGER"] as const).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </Select>
          <Field label="كلمة مرور مؤقتة" name="tempPassword" required minLength={6} hint="٦ أحرف على الأقل. يغيّرها المستخدم عند أول دخول." />
          <p className="mb-4 text-sm text-stone-500">تُمنح صلاحيات الدور تلقائيًا، ويمكنك تعديلها بعد الإنشاء.</p>
          <SubmitButton className="w-full">إنشاء المستخدم</SubmitButton>
        </ActionForm>
      </Section>
    </Page>
  );
}
