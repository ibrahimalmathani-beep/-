import { getActor } from "@/server/auth/actor";
import { listDecisions } from "@/server/services/decisions";
import { listTailors } from "@/server/services/users";
import { archiveDecisionAction, issueDecisionAction } from "@/app/actions/staff";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { DateTime, Empty, Field, Page, Section, TextArea } from "@/components/ui";

export default async function ManageDecisions() {
  const actor = await getActor();
  const [decisions, tailors] = await Promise.all([listDecisions(actor), listTailors()]);
  return (
    <Page title="القرارات الإدارية" back="/home">
      <Section title="قرار جديد">
        <ActionForm action={issueDecisionAction} resetOnSuccess>
          <Field label="العنوان" name="title" required />
          <TextArea label="نص القرار" name="body" required />
          <fieldset className="mb-4">
            <legend className="mb-2 font-medium">يصل إلى</legend>
            <label className="flex min-h-11 items-center gap-2"><input type="radio" name="scope" value="ALL" defaultChecked className="size-5 accent-indigo-brand" /> كل الخياطين</label>
            <label className="flex min-h-11 items-center gap-2"><input type="radio" name="scope" value="SPECIFIC" className="size-5 accent-indigo-brand" /> خياطين محددين:</label>
            <div className="ms-7 grid grid-cols-2 gap-1">
              {tailors.map((t) => (
                <label key={t.id} className="flex min-h-11 items-center gap-2"><input type="checkbox" name="userIds" value={t.id} className="size-5 accent-indigo-brand" /> {t.name}</label>
              ))}
            </div>
          </fieldset>
          <SubmitButton className="w-full">إصدار القرار</SubmitButton>
        </ActionForm>
      </Section>
      <Section title="القرارات السارية">
        {decisions.length === 0 ? <Empty>لا توجد قرارات.</Empty> : (
          <ul className="divide-y divide-stone-100">
            {decisions.map((d) => (
              <li key={d.id} className="py-3">
                <p className="font-bold">{d.title}</p>
                <p className="whitespace-pre-line">{d.body}</p>
                <p className="mt-1 text-sm text-stone-500">
                  {d.scope === "ALL" ? "عام" : d.recipients.map((r) => r.name).join("، ")} — اطّلع {d.readCount} من {d.recipients.length} — <DateTime d={d.createdAt} />
                </p>
                <ActionForm action={archiveDecisionAction} className="mt-2">
                  <input type="hidden" name="id" value={d.id} />
                  <SubmitButton variant="ghost" className="!min-h-10 text-sm">أرشفة</SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Page>
  );
}
