import { describe, expect, it } from 'vitest';
import { reviewSchema, reviewSnapshot } from './ai-review';
import { calculateQuote, defaultSelection, defaultClimate } from './workbook-metrage';
import type { Inputs } from './metrage';
describe('AI review boundaries', () => {
  it('reports thousand-toman prices without mutating stored toman rates', () => {
    const p: Inputs = { spans: 3, width: 9, length: 50, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 1, skylightButterfly: false };
    const prices = { __excel_A3__factory: 12345, __profit: 15 };
    const q = calculateQuote(p, defaultSelection, defaultClimate, prices, 15, 'factory');
    const snapshot = JSON.parse(reviewSnapshot(p, prices, q));
    expect(snapshot.currency).toBe('هزار تومان');
    expect(snapshot.enteredPrices.__excel_A3__factory).toBe(12.345);
    expect(snapshot.enteredPrices.__profit).toBe(15);
    expect(snapshot.groups[0].materials.find((material: { name: string }) => material.name.includes('لوله ۶۰ ضخامت ۲ میل بادبند نما')).rate).toBe(12.345);
    expect(snapshot.groups[0].materials.some((m: { rate: number | null }) => m.rate === null)).toBe(true);
    expect(prices).toEqual({ __excel_A3__factory: 12345, __profit: 15 });
  });
  it('rejects oversized inputs', () => {
    expect(reviewSchema.safeParse({ snapshot: 'x'.repeat(120001), notes: '' }).success).toBe(false);
    expect(reviewSchema.safeParse({ snapshot: '{}', notes: 'x'.repeat(2001) }).success).toBe(false);
  });
  it('rejects invalid dimensions at the server request schema boundary', () => {
    const specifications: Inputs = { spans: 3, width: 9, length: 40, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 1, skylightButterfly: false };
    expect(reviewSchema.safeParse({ snapshot: JSON.stringify({ specifications }), notes: '' }).success).toBe(true);
    expect(reviewSchema.safeParse({ snapshot: JSON.stringify({ specifications: { ...specifications, length: -1 } }), notes: '' }).success).toBe(false);
    expect(reviewSchema.safeParse({ snapshot: 'not-json', notes: '' }).success).toBe(false);
  });
});