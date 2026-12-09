"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-dvh bg-[#0A0A0A] text-[#F5EFE0] antialiased">
        <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
          <p className="mb-3 text-sm font-semibold tracking-[0.06em] text-[#C9A24B]">
            SER ACCESSORIES · سِـر
          </p>
          <h1 className="mb-3 text-3xl font-bold">حدث خطأ غير متوقع</h1>
          <h2 className="mb-6 text-xl text-[#E5C77A]" dir="ltr">
            Something went wrong
          </h2>
          <p className="mb-8 text-sm text-[#F5EFE0]/75">
            تعذّر تحميل هذه الصفحة حالياً. يرجى المحاولة مرة أخرى أو العودة للصفحة الرئيسية.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => reset()}
              className="border border-[#C9A24B] bg-[#C9A24B] px-6 py-3 text-sm font-medium text-[#0A0A0A] transition-opacity hover:opacity-90"
            >
              إعادة المحاولة / Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/ar"
              className="border border-[#C9A24B]/60 px-6 py-3 text-sm text-[#E5C77A] transition-colors hover:border-[#C9A24B]"
            >
              الرئيسية / Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
