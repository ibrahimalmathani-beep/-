"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "./ActionForm";
import { reviewAction } from "@/app/actions/staff";

export type ReviewLine = { id: string; itemName: string; qtySubmitted: number; catalogPrice: string | null; isNew: boolean };

const digits = (v: string) => v.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).trim();

export function ReviewForm({ entryId, lines }: { entryId: string; lines: ReviewLine[] }) {
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(lines.map((l) => [l.id, String(l.qtySubmitted)])));
  const changed = lines.some((l) => digits(qty[l.id] ?? "") !== String(l.qtySubmitted));
  return (
    <ActionForm action={reviewAction}>
      <input type="hidden" name="entryId" value={entryId} />
      <ul className="mb-4 divide-y divide-stone-100">
        {lines.map((l) => {
          const differs = digits(qty[l.id] ?? "") !== String(l.qtySubmitted);
          return (
            <li key={l.id} className="py-3">
              <input type="hidden" name="lineId" value={l.id} />
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <p className="text-lg font-medium">
                  {l.itemName}
                  {l.isNew && <span className="ms-2 rounded bg-thread/10 px-2 py-0.5 text-sm text-thread">صنف جديد</span>}
                </p>
                <p className="text-stone-600">المُرسَل: <bdi dir="ltr" className="font-bold">{l.qtySubmitted}</bdi></p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`q-${l.id}`} className="mb-1 block text-sm font-medium">العدد المعتمد — {l.itemName}</label>
                  <input
                    id={`q-${l.id}`} name={`qty_${l.id}`} inputMode="numeric" value={qty[l.id]}
                    onChange={(e) => setQty((s) => ({ ...s, [l.id]: e.target.value }))}
                    className={`min-h-12 w-full rounded-xl border px-3 text-lg ${differs ? "border-amber-500 bg-amber-50" : "border-stone-300"}`}
                  />
                </div>
                <div>
                  <label htmlFor={`p-${l.id}`} className="mb-1 block text-sm font-medium">سعر القطعة (ريال) — {l.itemName}</label>
                  <input
                    id={`p-${l.id}`} name={`price_${l.id}`} inputMode="decimal" defaultValue={l.catalogPrice ?? ""} required={l.isNew}
                    className="min-h-12 w-full rounded-xl border border-stone-300 px-3 text-lg"
                  />
                </div>
              </div>
              {l.isNew && (
                <label className="mt-2 flex min-h-11 items-center gap-2">
                  <input type="checkbox" name={`add_${l.id}`} defaultChecked className="size-5 accent-indigo-brand" />
                  أضف للأصناف بهذا السعر
                </label>
              )}
            </li>
          );
        })}
      </ul>
      {changed && (
        <div className="mb-4">
          <label htmlFor="reason" className="mb-1 block font-medium">سبب التعديل</label>
          <textarea id="reason" name="reason" rows={2} required className="w-full rounded-xl border border-amber-500 px-3 py-2" placeholder="يصل للخياط مع الإشعار" />
        </div>
      )}
      <SubmitButton className="w-full">{changed ? "اعتماد بعد التعديل" : "قبول الكل"}</SubmitButton>
    </ActionForm>
  );
}
