import "./globals.css";

export default function RootNotFound() {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-dvh bg-[#0A0A0A] text-[#F5EFE0] antialiased">
        <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
          <p className="mb-3 text-sm font-semibold tracking-[0.06em] text-[#C9A24B]">
            404 · سِـر
          </p>
          <h1 className="mb-3 text-3xl font-bold">الصفحة غير موجودة</h1>
          <h2 className="mb-6 text-xl text-[#E5C77A]" dir="ltr">
            Page not found
          </h2>
          <p className="mb-8 text-sm text-[#F5EFE0]/75">
            تعذّر العثور على هذه الصفحة. يمكنك العودة إلى المتجر بالعربية أو الإنجليزية.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/ar"
              className="border border-[#C9A24B] bg-[#C9A24B] px-6 py-3 text-sm font-medium text-[#0A0A0A] transition-opacity hover:opacity-90"
            >
              المتجر (عربي)
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/en"
              className="border border-[#C9A24B]/60 px-6 py-3 text-sm text-[#E5C77A] transition-colors hover:border-[#C9A24B]"
            >
              Store (English)
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
