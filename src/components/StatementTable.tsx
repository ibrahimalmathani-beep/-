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
    <div className="overflow-x-auto">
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
  );
}
