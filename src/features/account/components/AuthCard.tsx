import type { ReactNode } from "react";

/** Centered card used by every sign in / sign up screen. */
export function AuthCard({
  eyebrow,
  title,
  intro,
  children,
  footer,
}: {
  eyebrow?: string;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-8 px-6 py-16 md:py-24">
      <header className="flex flex-col gap-3">
        {eyebrow && <p className="enter type-eyebrow">{eyebrow}</p>}
        <h1 className="enter text-4xl [animation-delay:80ms]">{title}</h1>
        {intro && <div className="enter text-umber [animation-delay:160ms]">{intro}</div>}
      </header>
      <div className="enter rounded-2xl rounded-xl border border-espresso/12 bg-surface p-6 [animation-delay:200ms] sm:p-8">
        {children}
      </div>
      {footer && <div className="text-center text-small text-umber">{footer}</div>}
    </div>
  );
}

export function FormAlert({
  tone = "error",
  children,
}: {
  tone?: "error" | "success" | "info";
  children: ReactNode;
}) {
  const styles = {
    error: "border-red-400/50 bg-red-400/10 text-red-800",
    success: "border-emerald-500/40 bg-emerald-500/10 text-emerald-800",
    info: "border-gold/50 bg-gold/10 text-espresso",
  }[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-small ${styles}`}
    >
      {children}
    </div>
  );
}
