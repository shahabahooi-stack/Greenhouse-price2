import { describe, expect, it } from 'vitest';
import { purchaseItems, purchaseCsv, purchaseText } from './purchase-list';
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
  it('pools identical corridor goods and preserves their uses', () => {
    const items = purchaseItems(quote(group('structure', [['ورق بست', '__sheet_2mm', 2.5, 'کیلو']]), group('corridor', [['ورق بست', '__sheet_2mm', 1.5, 'کیلو']])));
    expect(items.map(i => i.qty)).toEqual([4]);
    expect(items[0]?.uses).toEqual(['structure · ورق بست', 'corridor · ورق بست']);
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
it('sums 42mm 2mm pipe for supports and headers across rate keys', () => {
  const items = purchaseItems(quote(group('structure', [
    ['لوله ۴۲ ضخامت ۲ ساپورت — ورق فابریک', 'support__factory', 10.25, 'متر'],
    ['لوله 42*2 سر انداز — ورق فابریک', 'header__factory', 20.5, 'متر'],
  ])));
  expect(items).toHaveLength(1);
  expect(items[0]?.qty).toBe(30.75);
  expect(items[0]?.uses).toEqual(['structure · لوله ۴۲ ضخامت ۲ ساپورت — ورق فابریک', 'structure · لوله 42*2 سر انداز — ورق فابریک']);
  expect(purchaseText(items, '', [])).toContain('ساپورت');
  expect(purchaseText(items, '', [])).toContain('سر انداز');
});
it('keeps different diameters, thicknesses, finishes and units distinct', () => {
  expect(purchaseItems(quote(group('structure', [
    ['لوله 42*2 — ورق فابریک', 'same', 1, 'متر'],
    ['لوله 40*2 — ورق فابریک', 'same', 2, 'متر'],
    ['لوله 42*1.5 — ورق فابریک', 'same', 3, 'متر'],
    ['لوله 42*2 — آبکاری‌شده', 'same', 4, 'متر'],
    ['لوله 42*2 — ورق فابریک', 'same', 5, 'کیلو'],
  ])))).toHaveLength(5);
});
