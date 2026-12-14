import { z } from 'zod';

export const STALE_PRICE_DAYS = 7;
export const PRICE_TIMESTAMPS_KEY = 'metrage-price-updates-v1';
export const priceTimestampsSchema = z.record(z.string(), z.number().finite().nonnegative());
export type PriceTimestamps = z.infer<typeof priceTimestampsSchema>;
export function priceFreshness(updatedAt: number | undefined, now: number) {
  if (updatedAt === undefined || !Number.isFinite(updatedAt) || updatedAt > now) return 'unknown';
  return now - updatedAt > STALE_PRICE_DAYS * 86400000 ? 'stale' : 'fresh';
}
export function recordPriceUpdate(updates: PriceTimestamps, key: string, value: number | undefined, now: number): PriceTimestamps {
  const next = { ...updates };
  if (value === undefined) delete next[key];
  else next[key] = now;
  return next;
}
export const formatPriceTime = (timestamp: number) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'Asia/Tehran', dateStyle: 'medium', timeStyle: 'short' }).format(timestamp);