import { cn } from "@/lib/cn";

export interface OptionGroupProps<T extends string> {
  name: string;
  label: string;
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T) => void;
}

/** Radio-based chip selector (native radios: keyboard + screen-reader friendly). */
export function OptionGroup<T extends string>({
  name,
  label,
  options,
  value,
  onChange,
}: OptionGroupProps<T>) {
  return (
    <fieldset>
      <legend className="mb-3 type-label text-gold-light">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex min-h-11 min-w-12 items-center justify-center border border-gold/30 px-4 py-2.5 text-center text-sm text-cream/80 transition-colors duration-300",
                "hover:border-gold/70 hover:text-gold",
                "peer-checked:border-gold peer-checked:bg-gold/15 peer-checked:text-gold-light",
                "peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold-light",
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
