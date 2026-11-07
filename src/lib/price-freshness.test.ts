import { describe, expect, it } from 'vitest';
import { priceFreshness, recordPriceUpdate, priceTimestampsSchema } from './price-freshness';

const now = Date.UTC(2026, 10, 7, 9, 57);
describe('price freshness', () => {
  it('warns only when a price is more than seven days old', () => {
    expect(priceFreshness(now - 7 * 86400000, now)).toBe('fresh');
    expect(priceFreshness(now - 7 * 86400000 - 1, now)).toBe('stale');
    expect(priceFreshness(now, now)).toBe('fresh');
  });
  it('keeps legacy missing dates and future dates unknown, not falsely fresh', () => {
    expect(priceFreshness(undefined, now)).toBe('unknown');
    expect(priceFreshness(now + 1, now)).toBe('unknown');
  });
  it('timestamps a rate without modifying other rate dates and clears on deletion', () => {
    const original = { a: now - 1000 };
    expect(recordPriceUpdate(original, 'b', 0, now)).toEqual({ a: now - 1000, b: now });
    expect(recordPriceUpdate(original, 'a', undefined, now)).toEqual({});
    expect(original).toEqual({ a: now - 1000 });
  });
  it('rejects malformed stored date metadata', () => {
    expect(priceTimestampsSchema.safeParse({ a: 'yesterday' }).success).toBe(false);
    expect(priceTimestampsSchema.safeParse({ a: -1 }).success).toBe(false);
  });
});