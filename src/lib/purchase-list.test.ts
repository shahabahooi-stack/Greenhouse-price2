import { describe, expect, it } from 'vitest';
import { purchaseItems, purchaseCsv } from './purchase-list';
import { emptyQuote, type QuoteGroup } from './workbook-metrage';

const group = (id: QuoteGroup['id'], rows: [string, string, number, string][]): QuoteGroup => ({
  id, title: id, base: 0, amount: 0, rate: 0,
  materials: rows.map(([title, priceKey, qty, unit], i) => ({ id: String(i), title, priceKey, qty, unit, source: 'B3', rate: 0, amount: 0 })),
});
const quote = (...groups: QuoteGroup[]) => ({ ...emptyQuote([], 'factory'), groups });

describe('purchase list', () => {
  it('sums identical goods without rounding fractional quantities', () => {
    const items = purchaseItems(quote(group('structure', [['لوله', '__excel_A3', 1.25, 'متر']]), group('rollup', [['لوله', '__excel_A3', 2.125, 'متر']])));
    expect(items).toHaveLength(1);
    expect(items[0]?.qty).toBe(3.375);
  });
  it('does not merge different products sharing the plated 2mm rate', () => {
    expect(purchaseItems(quote(group('structure', [['لوله ۳۲', '__metal_plated_2mm', 3, 'کیلو'], ['لوله ۶۰', '__metal_plated_2mm', 4, 'کیلو']])))).toHaveLength(2);
  });
  it('keeps corridor goods separate from main goods', () => {
    const items = purchaseItems(quote(group('structure', [['ورق بست', '__sheet_2mm', 2.5, 'کیلو']]), group('corridor', [['ورق بست', '__sheet_2mm', 1.5, 'کیلو']])));
    expect(items.map(i => i.qty)).toEqual([2.5, 1.5]);
  });
  it('sums raw connector sheets by thickness, not connector names', () => {
    const items = purchaseItems(quote(group('structure', [['بست الف', '__sheet_2mm', 2, 'کیلو'], ['بست ب', '__sheet_2mm', 3, 'کیلو'], ['بست ج', '__sheet_3mm', 4, 'کیلو']])));
    expect(items.map(i => i.qty)).toEqual([5, 4]);
  });
  it('excludes installation, transport and mist installation from market goods', () => {
    expect(purchaseItems(quote(group('installation', [['نصب', '__excel_I17', 50, 'متر مربع']]), group('transport', [['حمل', '__excel_I18', 50, 'متر مربع']]), group('mist', [['نصب مه‌پاش', '__excel_I14', 1, 'مجموع']])))).toEqual([]);
  });
  it('includes unresolved-rule warnings in the exported list', () => {
    const csv = purchaseCsv([], 'پروژه', ['متره کوریدور ناقص است']);
    expect(csv).toContain('پیش‌نویس — نیازمند بازبینی متره');
    expect(csv).toContain('متره کوریدور ناقص است');
  });
});