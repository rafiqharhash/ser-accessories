import { randomBytes } from "node:crypto";

/**
 * New row id: 24 lower case hex characters (96 random bits).
 * The admin API and checkout validate ids with this exact shape.
 */
export function newId(): string {
  return randomBytes(12).toString("hex");
}

export function isValidId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{24}$/i.test(value);
}
