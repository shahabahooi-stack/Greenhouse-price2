import { describe, expect, it } from 'vitest';
import { quotePriceFields } from './quote-price-fields';
import { calculateQuote, defaultSelection, defaultClimate, workbookPrices, extraPrices, type Selection } from './workbook-metrage';
import type { Inputs } from './metrage';

const p: Inputs = { spans: 3, width: 9, length: 50, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 1, skylightButterfly: false };
const none: Selection = Object.fromEntries(Object.keys(defaultSelection).map(key => [key, false])) as Selection;
const catalogue = [...workbookPrices, ...extraPrices];
describe('selected quote price fields', () => {
  it('shows no catalogue or sheet rates when no items are selected', () => {
    expect(quotePriceFields(calculateQuote(p, none, defaultClimate, {}, 15, 'factory'), catalogue)).toEqual([]);
  });
  it('shows concrete, cement, sand and blocks for construction alone', () => {
    // در v38 مصالح شامل بتن آماده، سیمان، ماسه و بلوک است.
    const fields = quotePriceFields(calculateQuote(p, { ...none, construction: true }, defaultClimate, {}, 15, 'factory'), catalogue);
    expect(fields.map(field => field.key).sort()).toEqual(['__v38_cementBag', '__v38_sandKg', 'blocks', 'concrete']);
  });
  it('excludes heating and fan prices from skeleton-only quotes', () => {
    const fields = quotePriceFields(calculateQuote(p, { ...none, structure: true }, defaultClimate, {}, 15, 'factory'), catalogue);
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.some(field => /burner|furnace/.test(field.key) || /فن/.test(field.title))).toBe(false);
    expect(new Set(fields.map(field => field.key)).size).toBe(fields.length);
  });
  it('prices the plated skeleton by kg with the semantic skeletonKg field, never factory per-metre fields', () => {
    const fields = quotePriceFields(calculateQuote(p, { ...none, structure: true }, defaultClimate, {}, 15, 'plated'), catalogue);
    expect(fields.some(field => field.key === '__v38_skeletonKg')).toBe(true);
    expect(fields.some(field => field.key.endsWith('__factory'))).toBe(false);
    expect(fields.some(field => field.key === '__metal_plated_2mm')).toBe(false);
  });
  it('includes every calculated corridor/material key without modifying saved prices', () => {
    const prices = { __excel_burner: 123000 };
    const quote = calculateQuote({ ...p, reverseCorridor: true, corridorWidth: 5 }, defaultSelection, defaultClimate, prices, 15, 'factory');
    const keys = new Set(quotePriceFields(quote, catalogue).map(field => field.key));
    for (const material of quote.groups.flatMap(group => group.materials)) expect(keys.has(material.priceKey)).toBe(true);
    expect(prices).toEqual({ __excel_burner: 123000 });
  });
});
