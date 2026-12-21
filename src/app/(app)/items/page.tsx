import { getActor } from "@/server/auth/actor";
import { assertCan } from "@/server/permissions";
import { listItems } from "@/server/services/items";
import { createItemAction, updateItemAction } from "@/app/actions/staff";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Field, Page, Section } from "@/components/ui";

export default async function Items() {
  const actor = await getActor();
  assertCan(actor, "items.manage");
  const items = await listItems({ includeInactive: true });
  return (
    <Page title="الأصناف والأسعار" back="/home">
      <Section title="صنف جديد">
        <ActionForm action={createItemAction} resetOnSuccess className="grid grid-cols-[1fr_8rem] items-end gap-3">
          <Field label="اسم الصنف" name="name" required />
          <Field label="سعر القطعة (ريال)" name="price" inputMode="decimal" required />
          <SubmitButton className="col-span-2">إضافة الصنف</SubmitButton>
        </ActionForm>
      </Section>
      <Section title="الأصناف الحالية">
        <p className="mb-3 text-sm text-stone-500">تغيير السعر يسري على ما يُعتمد بعده، ولا يغيّر الحركات السابقة.</p>
        <ul className="divide-y divide-stone-100">
          {items.map((i) => (
            <li key={i.id} className="py-3">
              <ActionForm action={updateItemAction} className="grid grid-cols-[1fr_7rem] items-end gap-x-3">
                <input type="hidden" name="id" value={i.id} />
                <div>
                  <label className="mb-1 block text-sm" htmlFor={`n-${i.id}`}>الاسم</label>
                  <input id={`n-${i.id}`} name="name" defaultValue={i.name} className="min-h-12 w-full rounded-xl border border-stone-300 px-3" />
                </div>
                <div>
                  <label className="mb-1 block text-sm" htmlFor={`p-${i.id}`}>السعر (ريال)</label>
                  <input id={`p-${i.id}`} name="price" inputMode="decimal" defaultValue={(i.priceHalalas / 100).toFixed(2)} className="min-h-12 w-full rounded-xl border border-stone-300 px-3" />
                </div>
                <label className="mt-2 flex min-h-11 items-center gap-2">
                  <input type="checkbox" name="active" defaultChecked={i.active} className="size-5 accent-indigo-brand" /> يظهر للخياطين
                </label>
                <SubmitButton variant="ghost" className="mt-2 !min-h-11">حفظ</SubmitButton>
              </ActionForm>
            </li>
          ))}
        </ul>
      </Section>
    </Page>
  );
}
