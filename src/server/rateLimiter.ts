export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number | null;
}

export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly hits = new Map<string, number[]>();

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string, nowMs: number = Date.now()): RateLimitResult {
    const windowStart = nowMs - this.windowMs;
    const existing = (this.hits.get(key) ?? []).filter((ts) => ts > windowStart);

    if (existing.length >= this.maxRequests) {
      const oldestInWindow = existing[0];
      const retryAfterMs = Math.max(1000, oldestInWindow + this.windowMs - nowMs);
      this.hits.set(key, existing);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    existing.push(nowMs);
    this.hits.set(key, existing);

    // Opportunistic cleanup so stale IPs do not accumulate indefinitely.
    if (this.hits.size > 500) {
      for (const [entryKey, timestamps] of this.hits.entries()) {
        const fresh = timestamps.filter((ts) => ts > windowStart);
        if (fresh.length === 0) {
          this.hits.delete(entryKey);
        } else {
          this.hits.set(entryKey, fresh);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - existing.length),
      retryAfterSeconds: null,
    };
  }
}
