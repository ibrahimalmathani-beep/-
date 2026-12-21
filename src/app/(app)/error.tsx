"use client";

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  const forbidden = /FORBIDDEN|missing permission/.test(error.message);
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="mb-3 text-xl font-bold text-indigo-brand">{forbidden ? "ليست لديك صلاحية لهذه الصفحة" : "حدث خطأ غير متوقع"}</h1>
      <p className="mb-6 text-stone-600">{forbidden ? "اطلب من المدير منحك الصلاحية إذا كنت تحتاجها." : "أعد المحاولة. إذا تكرر الخطأ أبلغ المدير."}</p>
      <button onClick={reset} className="min-h-12 rounded-xl bg-indigo-brand px-6 text-white">إعادة المحاولة</button>
    </main>
  );
}
