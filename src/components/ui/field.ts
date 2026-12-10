/** Shared styles for Input, Textarea and Select. */
export const fieldControl =
  "w-full rounded-lg bg-surface text-espresso border border-espresso/30 px-3 py-2 min-h-11 text-base " +
  "placeholder:text-umber transition-colors duration-300 " +
  "hover:border-espresso/60 focus:border-espresso focus:outline-2 focus:outline-offset-2 focus:outline-gold " +
  "disabled:opacity-40 disabled:cursor-not-allowed " +
  "aria-[invalid=true]:border-red-400/70";

export const fieldLabel = "mb-2 block type-label text-espresso";
export const fieldError = "mt-2 block text-small font-medium text-red-700";
export const fieldHint = "mt-1.5 block text-xs text-umber";
