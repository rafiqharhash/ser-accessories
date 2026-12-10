import { cn } from "@/shared/utils/cn";

export interface OptionGroupProps<T extends string> {
  name: string;
  label: string;
  options: {
    value: T;
    label: string;
    /** Optional colour dot (leather swatch). */ swatch?: string;
  }[];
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
  const selected = options.find((option) => option.value === value);
  return (
    <fieldset>
      <legend className="mb-3 type-label">
        {label}
        {selected && <span className="font-normal text-umber">: {selected.label}</span>}
      </legend>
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
                "flex min-h-11 min-w-12 items-center justify-center gap-2 rounded-lg border border-espresso/20 px-4 text-sm text-espresso transition-colors duration-300",
                "hover:border-espresso/60",
                "peer-checked:border-espresso peer-checked:bg-espresso peer-checked:text-canvas",
                "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold",
              )}
            >
              {option.swatch && (
                <span
                  aria-hidden="true"
                  className="size-4 rounded-full ring-1 ring-black/15"
                  style={{ backgroundColor: option.swatch }}
                />
              )}
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
