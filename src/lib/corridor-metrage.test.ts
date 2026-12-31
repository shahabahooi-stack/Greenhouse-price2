import { describe, expect, it } from 'vitest';
import { corridorInputs } from './corridor-metrage';
import type { Inputs } from './metrage';
import { calculateQuote, defaultSelection, defaultClimate, type Selection } from './workbook-metrage';
import { quoteProformaAmounts } from './proforma';

const p: Inputs = { spans: 3, width: 9, length: 50, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 1, skylightButterfly: false, reverseCorridor: true };
const only = (...ids: (keyof Selection)[]): Selection => Object.fromEntries(Object.keys(defaultSelection).map(id => [id, ids.includes(id as keyof Selection)])) as Selection;

describe('owner corridor engineering rules (v38)', () => {
  it('defaults to 5m and uses a single greenhouse with length equal to total main width', () => {
    const corridor = corridorInputs(p);
    expect(corridor.width).toBe(5);
    expect(corridor.length).toBe(27);
    expect(corridor.spans).toBe(1);
    expect(corridor.reverseCorridor).toBe(false);
    expect(corridorInputs({ ...p, spans: 4, width: 9.6, corridorWidth: 6 }).length).toBe(38.4);
    expect(corridorInputs({ ...p, corridorWidth: 6 }).width).toBe(6);
  });
  it('keeps a one-sided roof window below 50m and switches at the inclusive boundary', () => {
    for (const length of [45.1, 49.9]) {
      const corridor = corridorInputs({ ...p, length });
      expect(corridor.skylight).toBe(true);
      expect(corridor.skylightSpans).toBe(1);
      expect(corridor.skylightButterfly).toBe(false);
    }
    for (const length of [50, 50.1]) {
      expect(corridorInputs({ ...p, length }).skylightButterfly).toBe(true);
    }
  });
  it('requires a double-sided roof window from original 50m independently of half or corridor length', () => {
    expect(corridorInputs({ ...p, length: 50 }).skylightButterfly).toBe(true);
    expect(corridorInputs({ ...p, length: 80, skylight: false }).skylightButterfly).toBe(true);
  });
  it('floors the halves for a 50m corridor: 22+5+22 = 49m real length inside skeleton and cover groups', () => {
    const inputs: Inputs = { ...p, length: 50 };
    const combined = calculateQuote(inputs, only('structure', 'cover', 'cooling', 'heating', 'construction', 'installation'), defaultClimate, {}, 15, 'factory');
    expect(combined.squareMetres).toBe(1323);
    expect(combined.diagnostics.corridorRealLength).toBe(49);
    expect(combined.groups.some(g => g.id === 'corridor')).toBe(false);
    const all = combined.groups.flatMap(g => g.materials);
    expect(all.some(m => m.title.includes('کوریدور معکوس'))).toBe(true);
    expect(all.some(m => m.title.includes('پنجره سقفی کوریدور'))).toBe(true);
    expect(all.some(m => m.title.includes('پوشش کوریدور'))).toBe(true);
    expect(combined.issues.some(issue => issue.includes('منتظر تعریف'))).toBe(false);
    expect(combined.issues.some(issue => issue.includes('مصالح اختصاصی کوریدور'))).toBe(false);
    expect(quoteProformaAmounts(combined).total).toBe(combined.groups.filter(g => g.id !== 'transport').reduce((sum, g) => sum + Math.round(g.amount * 10), 0));
    for (const group of combined.groups) expect(group.amount).toBeCloseTo(group.base * 1.15, 8);
    expect(combined.total).toBeCloseTo(combined.groups.reduce((sum, group) => sum + group.amount, 0), 8);
  });
  it('uses two corridor roof-window lines from 50m up and keeps quantities separate when width changes from 5 to 6 metres', () => {
    const at80w5 = calculateQuote({ ...p, length: 80, corridorWidth: 5 }, only('structure', 'cover', 'cooling'), defaultClimate, {}, 0, 'factory');
    const at80w6 = calculateQuote({ ...p, length: 80, corridorWidth: 6 }, only('structure', 'cover', 'cooling'), defaultClimate, {}, 0, 'factory');
    // ورودی ۸۰ با عرض ۵: واقعی ۷۹؛ با عرض ۶: واقعی ۸۰
    expect(at80w5.squareMetres).toBe(2133);
    expect(at80w6.squareMetres).toBe(2160);
    expect(at80w5.diagnostics.corridorRealLength).toBe(79);
    expect(at80w6.diagnostics.corridorRealLength).toBe(80);
    const win5 = (at80w5.v38?.meta as { corridor?: { winLines: number } }).corridor?.winLines;
    const win6 = (at80w6.v38?.meta as { corridor?: { winLines: number } }).corridor?.winLines;
    expect(win5).toBe(2);
    expect(win6).toBe(2);
    const skylight5 = at80w5.groups.flatMap(g => g.materials).find(m => m.title.includes('پنجره سقفی کوریدور'));
    const skylight6 = at80w6.groups.flatMap(g => g.materials).find(m => m.title.includes('پنجره سقفی کوریدور'));
    expect(skylight5?.qty).toBe(54);
    expect(skylight6?.qty).toBe(54);
    expect(at80w5.groups.some(g => g.id === 'corridor')).toBe(false);
  });
  it('activates the corridor only above 45m in v38', () => {
    const at45 = calculateQuote({ ...p, length: 45 }, only('structure'), defaultClimate, {}, 0, 'factory');
    expect(at45.diagnostics.corridorRealLength).toBeUndefined();
    expect(at45.groups.flatMap(g => g.materials).some(m => m.title.includes('کوریدور معکوس'))).toBe(false);
    expect(at45.issues.some(issue => issue.includes('فقط برای طول بالای ۴۵'))).toBe(true);
  });
  it('does not quote corridor equipment or unselected skeleton/cover', () => {
    const selection = { ...defaultSelection, structure: false, cover: false, mist: true };
    const q = calculateQuote(p, selection, defaultClimate, {}, 0, 'factory');
    expect(q.groups.map(g => g.id)).toEqual(['mist']);
    expect(q.groups.flatMap(g => g.materials).some(m => m.title.includes('کوریدور'))).toBe(false);
  });
});
