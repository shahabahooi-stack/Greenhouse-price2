import { describe, expect, it } from 'vitest';
import { corridorInputs } from './corridor-metrage';
import type { Inputs } from './metrage';
import { calculateQuote, defaultSelection, defaultClimate } from './workbook-metrage';
import { quoteProformaAmounts } from './proforma';

const p: Inputs = { spans: 3, width: 9, length: 50, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 1, skylightButterfly: false, reverseCorridor: true };
describe('owner corridor engineering rules', () => {
  it('defaults to 5m and uses a single greenhouse with length equal to total main width', () => {
    const corridor = corridorInputs(p);
    expect(corridor.width).toBe(5);
    expect(corridor.length).toBe(27);
    expect(corridor.spans).toBe(1);
    expect(corridor.reverseCorridor).toBe(false);
    expect(corridorInputs({ ...p, spans: 4, width: 9.6, corridorWidth: 6 }).length).toBe(38.4);
    expect(corridorInputs({ ...p, corridorWidth: 6 }).width).toBe(6);
  });
  it('requires a one-sided roof window below 70m and defaults the boundary to one-sided', () => {
    for (const length of [50, 69.9, 70]) {
      const corridor = corridorInputs({ ...p, length });
      expect(corridor.skylight).toBe(true);
      expect(corridor.skylightSpans).toBe(1);
      expect(corridor.skylightButterfly).toBe(false);
    }
  });
  it('requires a double-sided roof window above original 70m independently of half or corridor length', () => {
    expect(corridorInputs({ ...p, length: 70.1 }).skylightButterfly).toBe(true);
    expect(corridorInputs({ ...p, length: 80, skylight: false }).skylightButterfly).toBe(true);
  });
  it('adds exactly the workbook corridor skeleton and cover, profit once and invoice rial once', () => {
    for (const length of [50, 80]) {
      const inputs = { ...p, length };
      const standaloneInputs = corridorInputs(inputs);
      const raw = calculateQuote(inputs, defaultSelection, defaultClimate, {}, 15, 'factory');
      const prices = Object.fromEntries(raw.groups.flatMap(g => g.materials).map(m => [m.priceKey, 100]));
      const corridor = calculateQuote(standaloneInputs, defaultSelection, defaultClimate, prices, 15, 'factory');
      const half = calculateQuote({ ...inputs, reverseCorridor: false, length: length / 2 }, defaultSelection, defaultClimate, prices, 15, 'factory');
      const combined = calculateQuote(inputs, defaultSelection, defaultClimate, prices, 15, 'factory');
      for (const group of combined.groups) {
        const expected = corridor.groups.find(g => g.id === group.id);
        expect(group.materials.filter(m => m.id.startsWith('corridor-')).map(m => [m.qty, m.priceKey, m.unit])).toEqual(expected?.materials.map(m => [m.qty, m.priceKey, m.unit]));
        expect(group.base).toBeCloseTo((half.groups.find(g => g.id === group.id)?.base ?? 0) * 2 + (expected?.base ?? 0), 8);
        expect(group.amount).toBeCloseTo(group.base * 1.15, 8);
      }
      expect(combined.squareMetres).toBe(27 * (length + 5));
      expect(quoteProformaAmounts(combined).total).toBe(combined.groups.reduce((sum, g) => sum + Math.round(g.amount * 10), 0));
      expect(combined.groups[0]?.materials.some(m => m.source.includes(length > 70 ? 'سازه با پنجره دوطرفه' : 'سازه با پنجره یکطرفه'))).toBe(true);
      expect(combined.issues.some(issue => issue.includes('مصالح اختصاصی کوریدور'))).toBe(false);
      expect(combined.issues.some(issue => issue.includes('۱۱٫۲ متر (L4)'))).toBe(true);
    }
  });
  it('does not quote corridor equipment or unselected skeleton/cover', () => {
    const selection = { ...defaultSelection, structure: false, cover: false, mist: true };
    const q = calculateQuote(p, selection, defaultClimate, {}, 0, 'factory');
    expect(q.groups.map(g => g.id)).toEqual(['mist']);
    expect(q.groups.flatMap(g => g.materials).some(m => m.id.startsWith('corridor-'))).toBe(false);
  });
});