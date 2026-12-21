import Link from "next/link";
import { formatSar } from "@/lib/money";

export function Page({ title, children, back, wide }: { title: string; children: React.ReactNode; back?: string; wide?: boolean }) {
  return (
    <main className={`mx-auto w-full ${wide ? "max-w-5xl" : "max-w-2xl"} px-4 pb-16 pt-5`}>
      <div className="mb-4 flex items-center gap-3">
        {back && (
          <Link href={back} className="rounded-lg px-2 py-1 text-indigo-brand hover:bg-indigo-brand/5" aria-label="رجوع">→</Link>
        )}
        <h1 className="text-2xl font-bold text-indigo-brand">{title}</h1>
      </div>
      {children}
    </main>
  );
}

export function Section({ title, children, action }: { title?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="mb-5 rounded-2xl bg-white p-4 shadow-[0_1px_0_#e5e1d8]">
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-lg font-medium text-indigo-brand">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Money, digits isolated LTR so the minus sign and separators stay in place. */
export function Amount({ halalas, className = "" }: { halalas: number; className?: string }) {
  const [num] = formatSar(halalas).split(" ");
  return (
    <span className={`${halalas < 0 ? "text-red-700" : ""} ${className}`}>
      <bdi dir="ltr">{num}</bdi> ر.س
    </span>
  );
}

export function Field({ label, name, hint, ...rest }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `f-${name}`;
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      <input id={id} name={name} {...rest} className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-base focus:border-indigo-brand focus:outline-none focus:ring-2 focus:ring-indigo-brand/20" />
      {hint && <p className="mt-1 text-sm text-stone-500">{hint}</p>}
    </div>
  );
}

export function TextArea({ label, name, ...rest }: { label: string; name: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = `f-${name}`;
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      <textarea id={id} name={name} rows={3} {...rest} className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base focus:border-indigo-brand focus:outline-none focus:ring-2 focus:ring-indigo-brand/20" />
    </div>
  );
}

export function Select({ label, name, children, ...rest }: { label: string; name: string; children: React.ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = `f-${name}`;
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      <select id={id} name={name} {...rest} className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-base focus:border-indigo-brand focus:outline-none">
        {children}
      </select>
    </div>
  );
}

/** The brand's running stitch: dashed while waiting, solid once approved, red when refused. */
export function StitchStatus({ status }: { status: "PENDING" | "APPROVED" | "ADJUSTED" | "REJECTED" | "CANCELLED" }) {
  const map = {
    PENDING: { label: "بانتظار المراجعة", line: "border-dashed border-thread" },
    APPROVED: { label: "معتمد", line: "border-solid border-emerald-700" },
    ADJUSTED: { label: "معتمد بعد تصحيح", line: "border-solid border-amber-600" },
    REJECTED: { label: "مرفوض", line: "border-solid border-red-700" },
    CANCELLED: { label: "ملغى", line: "border-dotted border-stone-400" },
  }[status];
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium">
      <span aria-hidden className={`inline-block w-8 border-t-[3px] ${map.line}`} />
      {map.label}
    </span>
  );
}

export function Empty({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-stone-600">
      <p>{children}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function LinkButton({ href, children, variant = "primary", className = "" }: { href: string; children: React.ReactNode; variant?: "primary" | "ghost"; className?: string }) {
  const s = variant === "primary" ? "bg-indigo-brand text-white" : "border border-indigo-brand/30 text-indigo-brand";
  return (
    <Link href={href} className={`inline-flex min-h-12 items-center justify-center rounded-xl px-5 font-medium ${s} ${className}`}>
      {children}
    </Link>
  );
}

export function riyadhDateTime(d: Date): string {
  const x = new Date(d.getTime() + 3 * 3600_000).toISOString();
  return `${x.slice(0, 10)} ${x.slice(11, 16)}`;
}

export function DateTime({ d }: { d: Date }) {
  return <bdi dir="ltr" className="text-sm text-stone-500">{riyadhDateTime(d)}</bdi>;
}
