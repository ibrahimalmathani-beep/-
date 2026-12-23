import Link from "next/link";
import type { StatementRow } from "@/server/services/ledger";
import { LEDGER_LABELS } from "@/server/services/ledger";
import { Amount, DateTime } from "./ui";

export function StatementTable({ rows, opening, vouchers, reverse }: {
  rows: StatementRow[];
  opening: number;
  vouchers: Map<string, { id: string; number: string; cancelled: boolean }>;
  reverse?: (row: StatementRow) => React.ReactNode;
}) {
  return (
    <>
    {/* phones: one card per movement, nothing cut off */}
    <ul className="divide-y divide-stone-100 sm:hidden">
      <li className="flex justify-between py-2 text-sm text-stone-500"><span>الرصيد الافتتاحي</span><Amount halalas={opening} /></li>
      {rows.map((r) => {
        const v = vouchers.get(r.id);
        return (
          <li key={r.id} className={`py-3 ${r.reversed ? "text-stone-400 line-through decoration-1" : ""}`}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-bold">{LEDGER_LABELS[r.type]}{r.itemName ? `: ${r.itemName}` : ""}</p>
              <span className="shrink-0 font-bold"><Amount halalas={r.amountHalalas} /></span>
            </div>
            {r.note && <p className="text-sm text-stone-500 no-underline">{r.note}</p>}
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-500">
              <DateTime d={r.createdAt} />
              {r.pieces ? <span><bdi dir="ltr">{r.pieces}</bdi> قطعة</span> : null}
              <span>الرصيد: <Amount halalas={r.runningHalalas} /></span>
              {v && <Link href={`/vouchers/${v.id}`} className="text-indigo-brand underline">سند {v.number}{v.cancelled ? " (ملغى)" : ""}</Link>}
            </div>
            {reverse && !r.reversed && r.type !== "REVERSAL" && <div className="mt-2">{reverse(r)}</div>}
          </li>
        );
      })}
    </ul>
    <div className="hidden overflow-x-auto sm:block">
      <table className="w-full min-w-[34rem] text-right">
        <thead className="border-b border-stone-200 text-sm text-stone-500">
          <tr><th className="py-2">التاريخ</th><th>البيان</th><th>القطع</th><th>المبلغ</th><th>الرصيد</th>{reverse && <th />}</tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          <tr className="text-stone-500"><td className="py-2" colSpan={4}>الرصيد الافتتاحي</td><td><Amount halalas={opening} /></td>{reverse && <td />}</tr>
          {rows.map((r) => {
            const v = vouchers.get(r.id);
            return (
              <tr key={r.id} className={r.reversed ? "text-stone-400 line-through decoration-1" : ""}>
                <td className="py-2 align-top"><DateTime d={r.createdAt} /></td>
                <td className="align-top">
                  <p>{LEDGER_LABELS[r.type]}{r.itemName ? `: ${r.itemName}` : ""}</p>
                  {r.note && <p className="text-sm text-stone-500 no-underline">{r.note}</p>}
                  {v && <Link href={`/vouchers/${v.id}`} className="text-sm text-indigo-brand underline">سند {v.number}{v.cancelled ? " (ملغى)" : ""}</Link>}
                </td>
                <td className="align-top"><bdi dir="ltr">{r.pieces || ""}</bdi></td>
                <td className="align-top"><Amount halalas={r.amountHalalas} /></td>
                <td className="align-top"><Amount halalas={r.runningHalalas} /></td>
                {reverse && <td className="align-top">{!r.reversed && r.type !== "REVERSAL" ? reverse(r) : null}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    </>
  );
}
