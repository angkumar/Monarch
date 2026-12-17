import type { Context } from 'hono';
import { AppError, clientIp } from './http';

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let lastCleanup = Date.now();

function cleanup(): void {
  const now = Date.now();
  if (now - lastCleanup < 60_000) return;
  lastCleanup = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/**
 * In-process fixed-window rate limiting. This is sufficient for one server
 * instance. A shared store is required when the API scales horizontally.
 */
export function enforceRateLimit(
  c: Context,
  name: string,
  limit: number,
  windowMs: number,
  identity?: string,
): void {
  cleanup();
  const ip = clientIp(c);
  const key = `${name}:${identity ?? ip}`;
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    c.header('Retry-After', String(retryAfter));
    throw new AppError(429, 'rate_limited', `Too many requests. Try again in ${retryAfter} seconds.`);
  }
}
