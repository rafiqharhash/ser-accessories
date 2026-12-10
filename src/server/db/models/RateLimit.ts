/** A row of `rate_limits`: a fixed window counter or a short lived lock. */
export interface RateLimitDoc {
  key: string;
  count: number;
  expiresAt: Date;
}
