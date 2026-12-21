import { getActor } from "@/server/auth/actor";
import { assertCan } from "@/server/permissions";
import { prisma } from "@/server/db";
import { listTailors } from "@/server/services/users";
import { riyadhMonthKey } from "@/lib/time";
import { runMonthlyAction } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { DateTime, Page, Section, Select } from "@/components/ui";

export default async function Reports({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const actor = await getActor();
  assertCan(actor, "reports.view");
  const sp = await searchParams;
  const current = riyadhMonthKey(new Date());
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : current;
  const [cy, cm] = current.split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(cy, cm - 1 - i, 1)).toISOString().slice(0, 7));
  const [tailors, reports] = await Promise.all([listTailors(), prisma.monthlyReport.findMany({ where: { month } })]);
  const byTailor = new Map(reports.map((r) => [r.tailorId, r]));
  return (
    <Page title="التقارير الشهرية" back="/home">
      <form className="mb-4 flex items-end gap-2">
        <div className="flex-1">
          <Select label="الشهر" name="month" defaultValue={month}>
            {months.map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
        </div>
        <button className="mb-4 min-h-12 rounded-xl border border-indigo-brand/30 px-4 text-indigo-brand">عرض</button>
      </form>
      <Section title={`شهر ${month}`}>
        <a href={`/api/export/monthly?month=${month}`} className="mb-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-indigo-brand px-5 font-medium text-white">تنزيل ملخص الشهر (Excel)</a>
        <ActionForm action={runMonthlyAction} confirm={`إصدار تقارير ${month} وإرسالها لكل الخياطين؟ من وصله تقريره لن يُرسل له مرة ثانية.`}>
          <input type="hidden" name="month" value={month} />
          <SubmitButton variant="ghost" className="w-full">إصدار وإرسال تقارير كل الخياطين</SubmitButton>
        </ActionForm>
      </Section>
      <Section title="تقارير الخياطين">
        <ul className="divide-y divide-stone-100">
          {tailors.map((t) => {
            const r = byTailor.get(t.id);
            return (
              <li key={t.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
                <span>
                  <span className="block font-medium">{t.name}</span>
                  <span className="text-sm text-stone-500">{r?.sentAt ? <>أُرسل <DateTime d={r.sentAt} /></> : r?.pdfPath ? "صدر ولم يُرسل" : "لم يصدر بعد"}</span>
                </span>
                <span className="flex items-center gap-3">
                  {r?.pdfPath && <a href={`/monthly/${r.id}`} className="text-indigo-brand underline">PDF</a>}
                  <a href={`/api/export/statement?tailor=${t.id}`} className="text-indigo-brand underline">كشف Excel</a>
                  <ActionForm action={runMonthlyAction}>
                    <input type="hidden" name="month" value={month} />
                    <input type="hidden" name="tailorId" value={t.id} />
                    <SubmitButton variant="ghost" className="!min-h-10 text-sm">{r?.sentAt ? "إعادة إصدار" : "إصدار وإرسال"}</SubmitButton>
                  </ActionForm>
                </span>
              </li>
            );
          })}
        </ul>
      </Section>
    </Page>
  );
}
