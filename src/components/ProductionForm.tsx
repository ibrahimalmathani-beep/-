"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "./ActionForm";
import type { FormState } from "@/app/actions/form";

type Item = { id: string; name: string };
type Row = { key: number; item: string };

export function ProductionForm({ items, days, action }: { items: Item[]; days: { value: string; label: string }[]; action: (p: FormState, f: FormData) => Promise<FormState> }) {
  const [rows, setRows] = useState<Row[]>([{ key: 0, item: items[0]?.id ?? "__new" }]);
  const [next, setNext] = useState(1);
  return (
    <ActionForm action={action}>
      <div className="mb-4">
        <label htmlFor="f-day" className="mb-1 block font-medium">اليوم</label>
        <select id="f-day" name="dayKey" className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3">
          {days.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
        </select>
      </div>
      {rows.map((r, i) => (
        <fieldset key={r.key} className="mb-3 rounded-2xl border border-stone-200 bg-white p-3">
          <legend className="px-1 text-sm text-stone-500">الصنف {i + 1}</legend>
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <div>
              <label htmlFor={`f-item-${r.key}`} className="mb-1 block font-medium">الصنف</label>
              <select
                id={`f-item-${r.key}`}
                name="item"
                value={r.item}
                onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, item: e.target.value } : x)))}
                className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3"
              >
                {items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
                <option value="__new">صنف جديد…</option>
              </select>
            </div>
            <div>
              <label htmlFor={`f-qty-${r.key}`} className="mb-1 block font-medium">العدد</label>
              <input id={`f-qty-${r.key}`} name="qty" inputMode="numeric" required autoComplete="off" className="min-h-12 w-full rounded-xl border border-stone-300 px-3 text-center text-lg" />
            </div>
          </div>
          {r.item === "__new" ? (
            <div className="mt-3">
              <label htmlFor={`f-name-${r.key}`} className="mb-1 block font-medium">اسم الصنف</label>
              <input id={`f-name-${r.key}`} name="itemName" required className="min-h-12 w-full rounded-xl border border-stone-300 px-3" />
              <p className="mt-1 text-sm text-stone-500">المشرف يحدد سعر القطعة عند الاعتماد.</p>
            </div>
          ) : (
            <input type="hidden" name="itemName" value="" />
          )}
          {rows.length > 1 && (
            <button type="button" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} className="mt-2 text-sm text-red-700">حذف هذا الصنف</button>
          )}
        </fieldset>
      ))}
      <button type="button" onClick={() => { setRows([...rows, { key: next, item: items[0]?.id ?? "__new" }]); setNext(next + 1); }}
        className="mb-4 min-h-12 w-full rounded-xl border-2 border-dashed border-thread text-thread">
        إضافة صنف
      </button>
      <div className="mb-4">
        <label htmlFor="f-note" className="mb-1 block font-medium">ملاحظة (اختياري)</label>
        <textarea id="f-note" name="note" rows={2} className="w-full rounded-xl border border-stone-300 px-3 py-2" />
      </div>
      <SubmitButton className="w-full !min-h-14 text-lg">إرسال للمراجعة</SubmitButton>
    </ActionForm>
  );
}
