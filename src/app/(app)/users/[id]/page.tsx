import { notFound } from "next/navigation";
import { getActor } from "@/server/auth/actor";
import { ALL_PERMISSIONS, PERMISSION_LABELS, ROLE_LABELS, assertCan, type Permission } from "@/server/permissions";
import { prisma } from "@/server/db";
import { resetPasswordAction, setActiveAction, updatePermissionsAction, updateProfileAction } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Field, Page, Section, Select } from "@/components/ui";

const GROUPS: { title: string; perms: Permission[] }[] = [
  { title: "الخياط", perms: ["production.submit", "withdrawal.request"] },
  { title: "الإنتاج والأصناف", perms: ["production.review", "items.manage"] },
  { title: "الخصومات والقرارات", perms: ["damage.record", "fine.record", "decision.issue"] },
  { title: "المال", perms: ["withdrawal.approve", "withdrawal.approve_overdraft", "settlement.perform", "vouchers.view_all"] },
  { title: "الإدارة", perms: ["reports.view", "users.manage", "settings.manage"] },
];

export default async function EditUser({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const actor = await getActor();
  assertCan(actor, "users.manage");
  const { id } = await params;
  const sp = await searchParams;
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u) notFound();
  const has = new Set(u.permissions);
  if (GROUPS.flatMap((g) => g.perms).length !== ALL_PERMISSIONS.length) throw new Error("permission groups out of date");
  return (
    <Page title={u.name} back="/users">
      {sp.created && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">أُنشئ الحساب. أعطه رقم جواله وكلمة المرور المؤقتة.</p>}
      {!u.active && <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-red-900">هذا الحساب موقوف ولا يستطيع الدخول.</p>}

      <Section title="الصلاحيات">
        <ActionForm action={updatePermissionsAction}>
          <input type="hidden" name="id" value={u.id} />
          {GROUPS.map((g) => (
            <fieldset key={g.title} className="mb-3">
              <legend className="mb-1 text-sm font-medium text-stone-500">{g.title}</legend>
              {g.perms.map((p) => (
                <label key={p} className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" name="permissions" value={p} defaultChecked={has.has(p)} className="size-5 accent-indigo-brand" />
                  {PERMISSION_LABELS[p]}
                </label>
              ))}
            </fieldset>
          ))}
          <SubmitButton className="w-full">حفظ الصلاحيات</SubmitButton>
        </ActionForm>
        <div className="mt-4 border-t border-stone-100 pt-3">
          <p className="mb-2 text-sm text-stone-500">أو طبّق قالبًا جاهزًا (يستبدل الصلاحيات الحالية):</p>
          <div className="flex flex-wrap gap-2">
            {(["TAILOR", "SUPERVISOR", "MANAGER"] as const).map((r) => (
              <ActionForm key={r} action={updatePermissionsAction} confirm={`استبدال صلاحيات ${u.name} بقالب «${ROLE_LABELS[r]}»؟`}>
                <input type="hidden" name="id" value={u.id} />
                <input type="hidden" name="template" value={r} />
                <SubmitButton variant="ghost" className="!min-h-11">قالب {ROLE_LABELS[r]}</SubmitButton>
              </ActionForm>
            ))}
          </div>
        </div>
      </Section>

      <Section title="البيانات">
        <ActionForm action={updateProfileAction}>
          <input type="hidden" name="id" value={u.id} />
          <Field label="الاسم" name="name" defaultValue={u.name} required />
          <Field label="رقم الجوال" name="phone" inputMode="tel" defaultValue={`0${u.phone.slice(3)}`} required />
          <Select label="الدور" name="roleLabel" defaultValue={u.roleLabel}>
            {(["TAILOR", "SUPERVISOR", "MANAGER"] as const).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </Select>
          <p className="mb-3 text-sm text-stone-500">تغيير الدور لا يغيّر الصلاحيات؛ استخدم القوالب أعلاه.</p>
          <SubmitButton variant="ghost" className="w-full">حفظ البيانات</SubmitButton>
        </ActionForm>
      </Section>

      <Section title="كلمة المرور">
        <ActionForm action={resetPasswordAction} resetOnSuccess>
          <input type="hidden" name="id" value={u.id} />
          <Field label="كلمة مرور مؤقتة جديدة" name="tempPassword" required minLength={6} />
          <SubmitButton variant="ghost" className="w-full">إعادة تعيين كلمة المرور</SubmitButton>
        </ActionForm>
      </Section>

      <Section title="حالة الحساب">
        <ActionForm action={setActiveAction} confirm={u.active ? `إيقاف حساب ${u.name}؟ سيُسجَّل خروجه من كل الأجهزة، وتبقى حركاته المالية كما هي.` : undefined}>
          <input type="hidden" name="id" value={u.id} />
          <input type="hidden" name="active" value={u.active ? "0" : "1"} />
          <SubmitButton variant={u.active ? "danger" : "primary"} className="w-full">{u.active ? "إيقاف الحساب" : "تفعيل الحساب"}</SubmitButton>
        </ActionForm>
      </Section>
    </Page>
  );
}
