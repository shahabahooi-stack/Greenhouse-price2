import { describe, expect, it } from 'vitest';
import { calculateQuote, defaultClimate, defaultSelection, type Selection, workbookPrices } from './workbook-metrage';
import { quoteProformaAmounts } from './proforma';
import type { Inputs } from './metrage';

const p: Inputs = { spans: 6, width: 9, length: 35, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 6, skylightButterfly: true };
const only = (...ids: (keyof Selection)[]): Selection => Object.fromEntries(Object.keys(defaultSelection).map(id => [id, ids.includes(id as keyof Selection)])) as Selection;
describe('owner workbook metrage', () => {
  it('keeps irrigation unpriced and unresolved until owner formulas arrive', () => {
    const q = calculateQuote(p, only('irrigation'), defaultClimate, {}, 15, 'factory');
    expect(defaultSelection.irrigation).toBe(false);
    expect(q.groups).toEqual([]);
    expect(q.total).toBe(0);
    expect(q.issues.some(issue => issue.includes('متره سیستم آبیاری'))).toBe(true);
    expect(calculateQuote(p, only(), defaultClimate, {}, 15).issues).toEqual([]);
  });
  it('sums all selected materials from two 25m three-span structures for a 50m reverse corridor', () => {
    const inputs = { ...p, spans: 3, length: 50, reverseCorridor: true, corridorWidth: 4 };
    const selected = Object.fromEntries(Object.keys(defaultSelection).map(id => [id, true])) as Selection;
    for (const type of ['factory', 'plated'] as const) {
      const halfInputs = { ...inputs, length: 25, reverseCorridor: false };
      const unpriced = calculateQuote(halfInputs, selected, defaultClimate, {}, 20, type);
      const prices = Object.fromEntries(unpriced.groups.flatMap(g => g.materials).map(m => [m.priceKey, 100]));
      const half = calculateQuote(halfInputs, selected, defaultClimate, prices, 20, type);
      const combined = calculateQuote(inputs, selected, defaultClimate, prices, 20, type);
      expect(combined.groups.filter(g => g.id !== 'corridor').map(g => g.id)).toEqual(half.groups.map(g => g.id));
      for (const group of combined.groups.filter(g => g.id !== 'corridor')) {
        const original = half.groups.find(g => g.id === group.id);
        expect(group.materials.filter(m => !m.id.startsWith('corridor-')).map(m => [m.priceKey, m.qty, m.amount])).toEqual(original?.materials.map(m => [m.priceKey, m.qty * 2, m.amount * 2]));
        const extra = group.materials.filter(m => m.id.startsWith('corridor-')).reduce((sum, m) => sum + m.amount, 0);
        expect(group.base).toBeCloseTo((original?.base ?? 0) * 2 + extra, 8);
        expect(group.amount).toBeCloseTo(group.base * 1.2, 8);
      }
      expect(combined.total).toBeCloseTo(combined.groups.reduce((sum, group) => sum + group.amount, 0), 8);
      expect(combined.squareMetres).toBe(1458);
      expect(combined.groups.find(g => g.id === 'construction')?.materials.find(m => m.priceKey === 'concrete')?.qty).toBe(19.6);
      expect(combined.groups.find(g => g.id === 'construction')?.materials.find(m => m.priceKey === 'blocks')?.qty).toBe(2882);
      expect(quoteProformaAmounts(combined).total).toBe(combined.groups.reduce((sum, group) => sum + Math.round(group.amount * 10), 0));
      expect(combined.issues.some(issue => issue.includes('مصالح اختصاصی کوریدور'))).toBe(false);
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
    expect(q.groups.find(g => g.id === 'cooling')?.materials.find(m => m.title === 'فن اگزاست ۱۴۰×۱۴۰')?.qty).toBeCloseTo(8.1, 8);
    expect(q.diagnostics.padArea).toBe(81);
    expect(q.diagnostics.tankLitres).toBe(2470.5);
  });
  it('puts one 1x1 exhaust fan and one 60 circulation fan per span in the ventilation item', () => {
    const q = calculateQuote(p, only('fan', 'cooling'), defaultClimate, {}, 0);
    const fan = q.groups.find(g => g.id === 'fan')?.materials ?? [];
    expect(fan.map(m => [m.title, m.qty])).toEqual([['فن اگزاست ۱×۱ بالای قوس', p.spans], ['فن سیرکوله ۶۰', p.spans]]);
    expect(fan.map(m => m.priceKey)).toEqual(['__excel_E10', '__fan_circulation_60']);
    expect(q.groups.find(g => g.id === 'cooling')?.materials.some(m => m.title.includes('۱۴۰×۱۴۰'))).toBe(true);
  });
  it('never drops the 140x140 fan count to zero, even where the old workbook had no rule', () => {
    const cases: [number, number, number][] = [[29, 50, 3.8], [30, 50, 3.8], [26, 47, 3.8], [26, 50, 6], [26, 45, 6.5]];
    for (const [length, light, temperatureRise] of cases) {
      const q = calculateQuote({ ...p, length }, only('cooling'), { ...defaultClimate, light, temperatureRise }, {}, 0);
      const qty = q.groups.find(g => g.id === 'cooling')?.materials.find(m => m.title.includes('۱۴۰×۱۴۰'))?.qty ?? 0;
      expect(qty, `length ${length}, light ${light}, rise ${temperatureRise}`).toBeGreaterThan(0);
    }
  });
  it('treats outside temperature continuously from -12 to -20 for heating', () => {
    const burners = (outsideTemperature: number) => calculateQuote(p, only('heating'), { ...defaultClimate, outsideTemperature }, {}, 0).groups[0]?.materials[0]?.qty ?? 0;
    const q = [-12, -13, -14, -15, -16, -17, -18, -19, -20].map(burners);
    for (let i = 1; i < q.length; i++) expect(q[i]!).toBeGreaterThan(q[i - 1]!);
    expect(burners(-14)).toBeCloseTo(3.631186944, 8);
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