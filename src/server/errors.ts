/**
 * A failure the caller can act on: `code` is stable (clients translate it),
 * `status` is the HTTP status the API layer answers with.
 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    public readonly details?: Record<string, unknown>,
  ) {
    super(code);
    this.name = "AppError";
  }
}
