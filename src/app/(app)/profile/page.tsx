import { getActor } from "@/server/auth/actor";
import { prisma } from "@/server/db";
import { ROLE_LABELS } from "@/server/permissions";
import { toggleWhatsappAction } from "@/app/actions/tailor";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { LinkButton, Page, Section } from "@/components/ui";

export default async function Profile() {
  const actor = await getActor();
  const u = await prisma.user.findUniqueOrThrow({ where: { id: actor.id } });
  return (
    <Page title="حسابي" back="/home">
      <Section>
        <p className="text-lg font-bold">{u.name}</p>
        <p className="text-stone-600">{ROLE_LABELS[u.roleLabel]} — <bdi dir="ltr">+{u.phone}</bdi></p>
      </Section>
      <Section title="إشعارات الواتساب">
        <ActionForm action={toggleWhatsappAction}>
          <label className="mb-4 flex min-h-12 items-center gap-3">
            <input type="checkbox" name="whatsapp" defaultChecked={u.whatsappEnabled} className="size-6 accent-indigo-brand" />
            <span>أرسل لي الإشعارات على الواتساب</span>
          </label>
          <SubmitButton variant="ghost">حفظ</SubmitButton>
        </ActionForm>
      </Section>
      <LinkButton href="/change-password" variant="ghost" className="w-full">تغيير كلمة المرور</LinkButton>
    </Page>
  );
}
