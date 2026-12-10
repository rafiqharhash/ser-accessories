/**
 * Single use tokens sent by email (table `auth_tokens`). Only a SHA-256 hash is stored,
 * so a database leak does not expose working links. Expired rows are ignored and purged
 * whenever a new token is issued.
 */
export type AuthTokenPurpose = "verify-email" | "reset-password";
