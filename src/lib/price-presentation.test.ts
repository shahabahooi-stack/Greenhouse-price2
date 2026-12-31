import { describe, expect, it } from 'vitest';
import { fromThousandToman, toThousandToman, priceInputValue, storedPriceValue, iranianPriceFields } from './price-presentation';
import { quoteProformaAmounts } from './proforma';
import { calculateQuote, defaultClimate, defaultSelection } from './workbook-metrage';
import type { Inputs } from './metrage';

describe('price presentation boundaries', () => {
  it('only exposes Iranian material fields after Iranian structure is selected', () => {
    const fields = [{ key: 'columns__factory' }, { key: 'plates' }];
    expect(iranianPriceFields('spanish', fields)).toEqual([]);
    expect(iranianPriceFields('iranian', fields)).toEqual(fields);
  });
  it('converts thousand-toman entries and existing stored toman prices without rescaling storage', () => {
    expect(fromThousandToman(125.5)).toBe(125500);
    expect(toThousandToman(125500)).toBe(125.5);
    expect(priceInputValue('__excel_A3__factory', 125500)).toBe(125.5);
    expect(storedPriceValue('__excel_A3__factory', 125.5)).toBe(125500);
  });
  it('does not convert profit percentages or kg-per-metre factors into currency', () => {
    expect(storedPriceValue('__profit', 15)).toBe(15);
    expect(priceInputValue('columns__kg_per_metre', 4.2)).toBe(4.2);
    expect(storedPriceValue('columns__kg_per_metre', 4.2)).toBe(4.2);
    expect(storedPriceValue('__sheet_density', 7850)).toBe(7850);
    expect(priceInputValue('__sheet_density', 7850)).toBe(7850);
  });
  it('keeps final official amounts in rial after thousand-toman price entry', () => {
    const p: Inputs = { spans: 3, width: 9, length: 50, columnHeight: 4, structure: 'iranian', covering: false, plasticTube: false, skylight: false, skylightSpans: 1, skylightButterfly: false };
    // در v38 مدل ایرانی کامل محاسبه می‌شود و قیمت اسکلت با skeletonKg کیلویی است (کلید قدیمی columns__factory مصرف نمی‌شود)؛
    // با fabM2=0 مبلغ قلم فقط وزن×قیمت است تا تبدیل هزارتومان→تومان→ریال دقیق دیده شود.
    const quote = calculateQuote(p, { ...defaultSelection, cover: false }, defaultClimate, { skeletonKg: storedPriceValue('skeletonKg', 100), fabM2: 0 }, 0, 'factory');
    const skeleton = quote.groups[0]?.materials.find(m => m.priceKey === '__v38_skeletonKg');
    expect(skeleton?.rate).toBe(100000);
    expect(skeleton?.qty).toBe(647.2);
    expect(quote.total).toBe(64720000);
    expect(toThousandToman(quote.total)).toBe(64720);
    expect(quoteProformaAmounts(quote).total).toBe(647200000);
  });
});
