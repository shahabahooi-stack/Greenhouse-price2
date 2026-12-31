import { describe, expect, it } from 'vitest';
import { purchaseItems, purchaseCsv, purchaseText } from './purchase-list';
import { emptyQuote, type QuoteGroup, type QuoteResult } from './workbook-metrage';

const group = (id: QuoteGroup['id'], rows: [string, string, number, string][]): QuoteGroup => ({
  id, title: id, base: 0, amount: 0, rate: 0,
  materials: rows.map(([title, priceKey, qty, unit], i) => ({ id: String(i), title, priceKey, qty, unit, source: 'B3', rate: 0, amount: 0 })),
});
const quote = (...groups: QuoteGroup[]) => ({ ...emptyQuote([], 'factory'), groups });
type V38Buy = NonNullable<QuoteResult['v38']>['buy'][number];
const buyRow = (overrides: Partial<V38Buy> = {}): V38Buy => ({
  group: 'گروه نمایشی موتور', title: 'قلم نمونه', spec: 'مشخصات فنی', unit: 'متر', qty: 1.25, price: 10, amount: 12.5,
  note: 'یادداشت موتور', supplierCat: 'لوله/ورق/پروفیل', sec: 'skeleton', ...overrides,
});
const withV38 = (buy: V38Buy[], includeSections: Record<string, boolean> = {}, legacy = quote()) => ({
  ...legacy,
  v38: { inputs: { includeSections }, items: [], buy, meta: {}, subtotal: 0, installAmount: 0, installPerM2: 0, fabAmount: 0, buyTotal: 0, descriptions: {} },
});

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
it('shows how many pieces of each element length make up a length item', () => {
  const make = (qty: number, count: number): QuoteGroup => ({ ...group('structure', []), materials: [{ id: 'a', title: 'پروفیل ۸۰×۸۰ ضخامت ۲ میل پایه‌های گلخانه — ورق فابریک', priceKey: 'k', qty, unit: 'متر', source: 'B9', rate: 0, amount: 0, pieces: [{ length: 4.7, count }] }] });
  const items = purchaseItems(quote(make(329, 70), make(100, 20)));
  expect(items).toHaveLength(1);
  expect(items[0]?.pieces).toEqual([{ length: 4.7, count: 90 }]);
  expect(purchaseText(items, '', [])).toContain('۹۰ قطعه ۴٫۷ متری');
  expect(purchaseCsv(items, '', [])).toContain('تعداد و اندازه قطعه');
});
it('rounds countable purchase units up to whole numbers and keeps measured units exact', () => {
  const items = purchaseItems(quote(group('structure', [
    ['پیچ ۸ در ۳', 'bolt', 120.2, 'عدد'],
    ['بست لامپی', 'clamp', 3.01, 'قطعه'],
    ['فن اگزاست', 'fan', 2.3, 'دستگاه'],
    ['لوله ۴۲', 'pipe', 30.75, 'متر'],
    ['ورق', '__sheet_2mm', 100.4, 'کیلو'],
  ])));
  expect(items.find(item => item.unit === 'عدد')?.qty).toBe(121);
  expect(items.find(item => item.unit === 'قطعه')?.qty).toBe(4);
  expect(items.find(item => item.unit === 'دستگاه')?.qty).toBe(3);
  expect(items.find(item => item.unit === 'متر')?.qty).toBe(30.75);
  expect(items.find(item => item.title.startsWith('ورق گالوانیزه'))?.qty).toBe(101);
});
it('counts 1x2 m market sheets from the pooled sheet weight', () => {
  const make = (qty: number): QuoteGroup => ({ ...group('structure', []), materials: [{ id: 'a', title: 'بست لامپی', priceKey: '__sheet_2mm', qty, unit: 'کیلو', source: 'M9', rate: 0, amount: 0, sheet: { thicknessMm: 2, density: 7850 } }] });
  const items = purchaseItems(quote(make(50), make(50)));
  expect(items).toHaveLength(1);
  expect(items[0]?.sheets).toEqual({ count: 4, thicknessMm: 2 });
  expect(purchaseText(items, '', [])).toContain('۴ شیت ۱×۲ متر');
  expect(purchaseCsv(items, '', [])).toContain('تعداد شیت ۱×۲ متر');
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

describe('v38 purchase list', () => {
  it('treats an empty v38 buy array as authoritative instead of falling back to legacy groups', () => {
    const old = quote(group('structure', [['legacy pipe', '__excel_A3', 8, 'متر']]));
    expect(purchaseItems(withV38([], {}, old))).toEqual([]);
  });

  it('keeps row.group as its display heading while mapping sec/supplierCat to QuotePanel category IDs', () => {
    const rows = [
      buyRow({ group: 'لوله و پروفیل گالوانیزه', title: 'لوله', sec: 'skeleton', supplierCat: 'لوله/ورق/پروفیل' }),
      buyRow({ group: 'پوشش', title: 'فیلم', sec: 'cover', supplierCat: 'پلاستیک/پلی‌کربنات/H' }),
      buyRow({ group: 'سرمایش', title: 'پمپ پد', sec: 'cooling', supplierCat: 'فن/پد/پمپ/کوره' }),
      buyRow({ group: 'مه‌پاش', title: 'نازل', sec: 'fogger', supplierCat: 'فن/پد/پمپ/کوره' }),
      buyRow({ group: 'گرمایش', title: 'کوره', sec: 'heating', supplierCat: 'فن/پد/پمپ/کوره' }),
      buyRow({ group: 'مصالح ساختمانی', title: 'بلوک', sec: 'materials', supplierCat: 'بتن/بلوک/سیمان' }),
      buyRow({ group: 'مصالح نامشخص sec', title: 'شن', sec: 'unknown', supplierCat: 'بتن/بلوک/سیمان' }),
    ];
    const items = purchaseItems(withV38(rows));
    expect(items.map(item => [item.title, item.section, item.sectionTitle])).toEqual([
      ['لوله', 'structure', 'لوله و پروفیل گالوانیزه'], ['فیلم', 'cover', 'پوشش'], ['پمپ پد', 'cooling', 'سرمایش'],
      ['نازل', 'mist', 'مه‌پاش'], ['کوره', 'heating', 'گرمایش'], ['بلوک', 'construction', 'مصالح ساختمانی'],
      ['شن', 'construction', 'مصالح نامشخص sec'],
    ]);
  });

  it('retains v38 spec and note and merges only rows with the same display group', () => {
    const items = purchaseItems(withV38([
      buyRow({ qty: 2, spec: 'قطر ۴۲ میلی‌متر', note: 'شاخه ۶ متری' }),
      buyRow({ qty: 3, spec: 'قطر ۴۲ میلی‌متر', note: 'کنترل برش' }),
      buyRow({ group: 'گروه دیگر', qty: 1, spec: 'ضخامت ۲ میلی‌متر', note: 'آبکاری' }),
    ]));
    expect(items).toHaveLength(2);
    expect(items[0]?.qty).toBe(5);
    expect(items[0]?.sources).toEqual(['قطر ۴۲ میلی‌متر', 'شاخه ۶ متری', 'کنترل برش']);
    expect(items[1]?.sectionTitle).toBe('گروه دیگر');
  });

  it.each([
    ['skeleton', 'skeleton'], ['cover', 'cover'], ['cooling', 'cooling'],
    ['fogger', 'fogger'], ['heating', 'heating'], ['materials', 'materials'],
  ])('filters rows when the %s checkbox is off', (sec, flag) => {
    const rows = [
      buyRow({ title: 'skeleton', sec: 'skeleton' }), buyRow({ title: 'cover', sec: 'cover' }),
      buyRow({ title: 'cooling', sec: 'cooling' }), buyRow({ title: 'fogger', sec: 'fogger' }),
      buyRow({ title: 'heating', sec: 'heating' }), buyRow({ title: 'materials', sec: 'materials' }),
      buyRow({ title: 'install', sec: 'install' }),
    ];
    const includeSections = { skeleton: true, cover: true, cooling: true, fogger: true, heating: true, materials: true, install: true, [flag]: false };
    expect(purchaseItems(withV38(rows, includeSections)).map(item => item.title)).toEqual(
      ['skeleton', 'cover', 'cooling', 'fogger', 'heating', 'materials'].filter(title => title !== sec),
    );
  });

  it('never exposes installation as a purchase item even when its checkbox is on', () => {
    expect(purchaseItems(withV38([buyRow({ title: 'نصب', sec: 'install' })], { install: true }))).toEqual([]);
  });

  it('uses estimate-specific copy instead of calling v38 quantities net and waste-free', () => {
    const items = purchaseItems(withV38([buyRow()]));
    const text = purchaseText(items, '', [], 'v38');
    const csv = purchaseCsv(items, '', [], 'v38');
    expect(text).toContain('برآورد خرید موتور v38');
    expect(csv).toContain('برآورد خرید موتور v38');
    expect(text).not.toContain('خالص بدون پرت');
    expect(csv).not.toContain('خالص بدون پرت');
  });
});
