import Link from "next/link";
import { getActor } from "@/server/auth/actor";
import { can } from "@/server/permissions";
import { DomainError } from "@/server/errors";
import { listTailors } from "@/server/services/users";
import { listItems } from "@/server/services/items";
import { recordDamageAction, recordFineAction } from "@/app/actions/staff";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Field, Page, Section, Select, TextArea } from "@/components/ui";

export default async function NewDeduction({ searchParams }: { searchParams: Promise<{ type?: string; tailor?: string }> }) {
  const actor = await getActor();
  const canFine = can(actor, "fine.record");
  const canDamage = can(actor, "damage.record");
  if (!canFine && !canDamage) throw new DomainError("FORBIDDEN");
  const sp = await searchParams;
  const type = sp.type === "damage" && canDamage ? "damage" : sp.type === "fine" && canFine ? "fine" : canDamage ? "damage" : "fine";
  const [tailors, items] = await Promise.all([listTailors(), type === "damage" ? listItems() : Promise.resolve([])]);
  const tab = (t: "damage" | "fine", label: string) => (
    <Link
      href={`/deductions/new?type=${t}${sp.tailor ? `&tailor=${sp.tailor}` : ""}`}
      aria-current={type === t ? "page" : undefined}
      className={`flex min-h-12 flex-1 items-center justify-center rounded-xl font-medium ${type === t ? "bg-indigo-brand text-white" : "text-indigo-brand"}`}
    >{label}</Link>
  );
  const tailorSelect = (
    <Select label="الخياط" name="tailorId" defaultValue={sp.tailor ?? ""} required>
      <option value="" disabled>اختر الخياط</option>
      {tailors.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
    </Select>
  );
  return (
    <Page title="تسجيل تالف أو غرامة" back={sp.tailor ? `/tailors/${sp.tailor}` : "/home"}>
      {canFine && canDamage && <nav className="mb-4 flex gap-2 rounded-2xl bg-white p-1">{tab("damage", "قطع تالفة")}{tab("fine", "غرامة")}</nav>}
      <Section>
        <p className="mb-4 text-stone-600">يُخصم المبلغ من رصيد الخياط ويصدر سند خصم، ويصله إشعار بالسبب.</p>
        {type === "fine" ? (
          <ActionForm action={recordFineAction} resetOnSuccess>
            {tailorSelect}
            <Field label="مبلغ الغرامة (ريال)" name="amount" inputMode="decimal" required />
            <TextArea label="السبب" name="reason" required />
            <SubmitButton className="w-full">تسجيل الغرامة</SubmitButton>
          </ActionForm>
        ) : (
          <ActionForm action={recordDamageAction} resetOnSuccess>
            {tailorSelect}
            <Select label="الصنف" name="itemId" required defaultValue="">
              <option value="" disabled>اختر الصنف</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} — {(i.priceHalalas / 100).toFixed(2)} ر.س</option>)}
            </Select>
            <Field label="عدد القطع التالفة" name="qty" inputMode="numeric" required />
            <Field label="سعر القطعة للخصم (ريال)" name="price" inputMode="decimal" hint="اتركه فارغًا لاستخدام سعر الصنف" />
            <TextArea label="ملاحظة" name="note" />
            <SubmitButton className="w-full">تسجيل التالف</SubmitButton>
          </ActionForm>
        )}
      </Section>
    </Page>
  );
}
