import { describe, expect, it } from 'vitest';
import { calculateQuote, defaultClimate, defaultSelection, type Selection, workbookPrices } from './workbook-metrage';
import { quoteProformaAmounts } from './proforma';
import type { Inputs } from './metrage';

const p: Inputs = { spans: 6, width: 9, length: 35, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 6, skylightButterfly: true };
const only = (...ids: (keyof Selection)[]): Selection => Object.fromEntries(Object.keys(defaultSelection).map(id => [id, ids.includes(id as keyof Selection)])) as Selection;
describe('owner workbook metrage', () => {
  it('sums all selected materials from two 25m three-span structures for a 50m reverse corridor', () => {
    const inputs = { ...p, spans: 3, length: 50, reverseCorridor: true, corridorWidth: 4 };
    const selected = Object.fromEntries(Object.keys(defaultSelection).map(id => [id, true])) as Selection;
    for (const type of ['factory', 'plated'] as const) {
      const halfInputs = { ...inputs, length: 25, reverseCorridor: false };
      const unpriced = calculateQuote(halfInputs, selected, defaultClimate, {}, 20, type);
      const prices = Object.fromEntries(unpriced.groups.flatMap(g => g.materials).map(m => [m.priceKey, 100]));
      const half = calculateQuote(halfInputs, selected, defaultClimate, prices, 20, type);
      const combined = calculateQuote(inputs, selected, defaultClimate, prices, 20, type);
      expect(combined.groups.map(g => g.id)).toEqual(half.groups.map(g => g.id));
      for (const group of combined.groups) {
        const original = half.groups.find(g => g.id === group.id);
        expect(group.materials.map(m => [m.priceKey, m.qty, m.amount])).toEqual(original?.materials.map(m => [m.priceKey, m.qty * 2, m.amount * 2]));
        expect(group.base).toBe((original?.base ?? 0) * 2);
        expect(group.amount).toBe((original?.amount ?? 0) * 2);
      }
      expect(combined.total).toBe(half.total * 2);
      expect(combined.squareMetres).toBe(1458);
      expect(combined.groups.find(g => g.id === 'construction')?.materials.find(m => m.priceKey === 'concrete')?.qty).toBe(19.6);
      expect(combined.groups.find(g => g.id === 'construction')?.materials.find(m => m.priceKey === 'blocks')?.qty).toBe(2882);
      expect(quoteProformaAmounts(combined).total).toBe(half.groups.reduce((sum, group) => sum + Math.round(group.amount * 20), 0));
      expect(combined.issues.some(issue => issue.includes('مصالح اختصاصی کوریدور'))).toBe(true);
      expect(calculateQuote({ ...inputs, corridorWidth: 0 }, selected, defaultClimate, prices, 20, type).issues.some(issue => issue.includes('بیشتر از صفر'))).toBe(true);
    }
  });
  it('restores blocks and concrete as independently selected construction materials', () => {
    const inputs = { ...p, spans: 3, length: 30, covering: false };
    const q = calculateQuote(inputs, only('construction'), defaultClimate, { blocks: 100, concrete: 1000 }, 20);
    expect(q.groups.map(g => g.id)).toEqual(['construction']);
    expect(q.groups[0]?.materials.map(m => [m.priceKey, m.qty])).toEqual([['concrete', 11.5], ['blocks', 1579]]);
    expect(q.total).toBe(203280);
    expect(quoteProformaAmounts(q).rows[0]?.amount).toBe(2032800);
    expect(calculateQuote(inputs, only(), defaultClimate, {}, 0).groups).toEqual([]);
  });
  it('does not include construction concrete in the Iranian structure group', () => {
    const q = calculateQuote({ ...p, structure: 'iranian' }, only('structure', 'construction'), defaultClimate, {}, 0);
    expect(q.groups.find(g => g.id === 'structure')?.materials.some(m => m.priceKey === 'concrete')).toBe(false);
    expect(q.groups.flatMap(g => g.materials).filter(m => m.priceKey === 'concrete')).toHaveLength(1);
  });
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