import { describe, expect, it } from 'vitest';
import { metalPriceKey, metalQuantity } from './metal-material';
import { calculateQuote, defaultClimate, defaultSelection } from './workbook-metrage';
import type { Inputs } from './metrage';

const p: Inputs = { spans: 6, width: 9, length: 35, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 6, skylightButterfly: true };
describe('factory and plated metal', () => {
  it('prices factory metal by linear metres', () => {
    expect(metalQuantity(60, 2, 'factory')).toEqual({ qty: 60, unit: 'متر', valid: true });
    const q = calculateQuote(p, { ...defaultSelection, cover: false }, defaultClimate, { __excel_A3__factory: 100 }, 0, 'factory');
    expect(q.groups[0]?.materials[0]?.qty).toBe(1080);
    expect(q.groups[0]?.materials[0]?.unit).toBe('متر');
    expect(q.groups[0]?.materials[0]?.amount).toBe(108000);
    expect(q.groups[0]?.materials.find(m => m.priceKey === '__excel_A9__factory')?.qty).toBe(329);
  });
  it('prices plated metal by kilograms using the workbook weight per metre', () => {
    expect(metalQuantity(60, 2, 'plated')).toEqual({ qty: 120, unit: 'کیلو', valid: true });
    const q = calculateQuote(p, { ...defaultSelection, cover: false }, defaultClimate, { __excel_A3__plated: 200 }, 0, 'plated');
    const first = q.groups[0]?.materials[0];
    expect(first?.unit).toBe('کیلو');
    expect(first?.qty).toBeCloseTo(180 * (0.785 * 0.02 * 3.14 * 6 * 60 * 1.1), 6);
    expect(first?.amount).toBeCloseTo(702792.288, 6);
  });
  it('never reuses rates between modes or invents missing weight factors', () => {
    expect(metalPriceKey('pipe', 'factory')).not.toBe(metalPriceKey('pipe', 'plated'));
    expect(metalQuantity(60, undefined, 'plated').valid).toBe(false);
    const q = calculateQuote(p, { ...defaultSelection, cover: false }, defaultClimate, { __excel_A3__plated: 200 }, 0, 'factory');
    expect(q.groups[0]?.materials[0]?.amount).toBe(0);
    expect(q.missing.some(m => m.priceKey === '__excel_A3__factory')).toBe(true);
  });
});