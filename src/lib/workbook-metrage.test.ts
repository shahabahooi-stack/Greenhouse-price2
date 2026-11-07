import { describe, expect, it } from 'vitest';
import { calculateQuote, defaultClimate, defaultSelection, type Selection, workbookPrices } from './workbook-metrage';
import { quoteProformaAmounts } from './proforma';
import type { Inputs } from './metrage';

const p: Inputs = { spans: 6, width: 9, length: 35, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 6, skylightButterfly: true };
const only = (...ids: (keyof Selection)[]): Selection => Object.fromEntries(Object.keys(defaultSelection).map(id => [id, ids.includes(id as keyof Selection)])) as Selection;
describe('owner workbook metrage', () => {
  it('calculates only selected items and sends only those to the invoice', () => {
    const q = calculateQuote(p, only('mist'), defaultClimate, {}, 0);
    expect(q.groups.map(g => g.id)).toEqual(['mist']);
    expect(quoteProformaAmounts(q).rows.map(r => r.id)).toEqual(['mist']);
    expect(q.groups[0]?.materials.find(m => m.title === 'تعداد نازل')?.qty).toBe(420);
    expect(q.groups[0]?.materials.find(m => m.title === 'متراژ شلنگ')?.qty).toBe(478);
    expect(calculateQuote(p, only(), defaultClimate, {}, 0).total).toBe(0);
  });
  it('uses exact workbook heating energy and burner count', () => {
    const q = calculateQuote(p, only('heating'), defaultClimate, {}, 0);
    expect(q.groups[0]?.materials[0]?.qty).toBeCloseTo(3.631186944, 8);
    const ordinary = calculateQuote(p, only('heating'), { ...defaultClimate, heatingMode: 'ordinary' }, {}, 0);
    expect(ordinary.groups[0]?.materials[0]?.qty).toBe(2.3625);
  });
  it('keeps workbook fractional fan and pad quantities', () => {
    const q = calculateQuote(p, only('fan', 'cooling'), defaultClimate, {}, 0);
    expect(q.groups.find(g => g.id === 'fan')?.materials[0]?.qty).toBeCloseTo(8.1, 8);
    expect(q.diagnostics.padArea).toBe(81);
    expect(q.diagnostics.tankLitres).toBe(2470.5);
  });
  it('applies profit to every selected item and converts toman once to rial', () => {
    const prices = { __excel_I17: 100, __excel_I18: 200 };
    const q = calculateQuote(p, only('installation', 'transport'), defaultClimate, prices, 25);
    expect(q.groups.map(g => g.amount)).toEqual([236250, 472500]);
    expect(quoteProformaAmounts(q).rows.map(r => r.amount)).toEqual([2362500, 4725000]);
    expect(quoteProformaAmounts(q).total).toBe(7087500);
  });
  it('does not use saved spreadsheet prices as current prices', () => {
    const q = calculateQuote(p, only('mist'), defaultClimate, {}, 15);
    expect(q.total).toBe(0);
    expect(q.missing.length).toBeGreaterThan(0);
    expect(workbookPrices.some(row => row.key === '__excel_I3')).toBe(true);
  });
  it('retains fixed mist installation amount instead of inventing area multiplication', () => {
    const q = calculateQuote(p, only('mist'), defaultClimate, { __excel_I14: 400000 }, 0);
    expect(q.groups[0]?.materials.find(m => m.priceKey === '__excel_I14')?.amount).toBe(400000);
  });
});