/** SQL NULL becomes `undefined`, matching the optional fields of the `*Doc` types. */
export function opt<T>(value: T | null): T | undefined {
  return value === null ? undefined : value;
}

/** Reads a JSON column that should hold an array. */
export function jsonArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** Reads a JSON column that should hold an object, or nothing. */
export function jsonObject<T>(value: unknown): T | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as T)
    : undefined;
}

/** Dates inside JSON columns come back as ISO strings. */
export function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}
