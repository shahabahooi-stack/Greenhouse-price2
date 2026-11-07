import { describe, expect, it } from 'vitest';
import { dimensionErrors, validateDimensionDraft } from './dimension-validation';
import { calculateQuote, defaultClimate, defaultSelection } from './workbook-metrage';
import type { Inputs } from './metrage';

const p: Inputs = { spans: 3, width: 9, length: 40, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 1, skylightButterfly: false };
describe('dimension validation', () => {
  it('accepts 40 metres, decimal lengths and Persian/Arabic digits', () => {
    expect(dimensionErrors(p)).toEqual({});
    expect(validateDimensionDraft('۴۰', 5)).toBeUndefined();
    expect(validateDimensionDraft('٥٠٫٥', 5)).toBeUndefined();
  });
  it('rejects empty, malformed, nonfinite and negative input', () => {
    for (const draft of ['', 'abc', 'Infinity', '-1', '1e99']) expect(validateDimensionDraft(draft, 5)).toBeDefined();
    expect(dimensionErrors({ ...p, length: NaN }).length).toBeDefined();
  });
  it('rejects lengths below the existing 5 metre minimum', () => {
    expect(dimensionErrors({ ...p, length: 4 }).length).toBeDefined();
  });
  it('requires positive integer span counts', () => {
    for (const spans of [0, 1.5]) expect(dimensionErrors({ ...p, spans }).spans).toBeDefined();
  });
  it('requires active window spans within total spans and integral', () => {
    for (const skylightSpans of [0, 1.5, 4]) expect(dimensionErrors({ ...p, skylight: true, skylightSpans }).skylightSpans).toBeDefined();
    expect(dimensionErrors({ ...p, skylight: true, skylightSpans: 3 })).toEqual({});
  });
  it('requires positive corridor width only for an active corridor', () => {
    expect(dimensionErrors({ ...p, length: 50, reverseCorridor: true, corridorWidth: 0 }).corridorWidth).toBeDefined();
    expect(dimensionErrors({ ...p, length: 50, reverseCorridor: true, corridorWidth: 5 })).toEqual({});
    expect(dimensionErrors({ ...p, reverseCorridor: false, corridorWidth: 0 })).toEqual({});
  });
  it('rejects zero width and heights outside existing options', () => {
    expect(dimensionErrors({ ...p, width: 0 }).width).toBeDefined();
    for (const columnHeight of [2, 6]) expect(dimensionErrors({ ...p, columnHeight }).columnHeight).toBeDefined();
  });
  it('blocks the price engine itself for invalid dimensions', () => {
    const quote = calculateQuote({ ...p, spans: 1.5 }, defaultSelection, defaultClimate, {}, 15);
    expect(quote.groups).toEqual([]);
    expect(quote.total).toBe(0);
    expect(quote.issues.length).toBeGreaterThan(0);
  });
});