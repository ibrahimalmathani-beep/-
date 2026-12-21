export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-indigo-brand px-5 py-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/sahab-logo-reverse.svg" alt="سحاب" className="mb-8 h-20 w-auto" />
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">{children}</div>
    </main>
  );
}
