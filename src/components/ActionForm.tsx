"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/actions/form";

type Action = (prev: FormState, data: FormData) => Promise<FormState>;

export function ActionForm({
  action, children, className, resetOnSuccess = false, confirm,
}: { action: Action; children: React.ReactNode; className?: string; resetOnSuccess?: boolean; confirm?: string }) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      {state?.error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-red-800">{state.error}</p>
      )}
      {state?.ok && (
        <p role="status" className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-900">{state.ok}</p>
      )}
    </form>
  );
}

export function SubmitButton({ children, variant = "primary", className = "" }: { children: React.ReactNode; variant?: "primary" | "danger" | "ghost"; className?: string }) {
  const { pending } = useFormStatus();
  const styles = {
    primary: "bg-indigo-brand text-white hover:bg-[#2a3770]",
    danger: "bg-red-700 text-white hover:bg-red-800",
    ghost: "border border-indigo-brand/30 text-indigo-brand hover:bg-indigo-brand/5",
  }[variant];
  return (
    <button type="submit" disabled={pending} className={`min-h-12 rounded-xl px-5 text-base font-medium transition disabled:opacity-60 ${styles} ${className}`}>
      {pending ? "جارٍ الحفظ…" : children}
    </button>
  );
}
