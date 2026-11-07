import { describe, expect, it } from 'vitest';
import { groupedPriceFields, priceCategory } from './price-catalogue';
import { workbookPrices, extraPrices } from './workbook-metrage';
import { selectedPriceFields } from './metal-material';

describe('comprehensive material price categories', () => {
  it('separates sheets, pipes, profiles, screws and clamps within structure', () => {
    expect(priceCategory({ key: '__excel_A13', title: 'ورق گالوانیزه ناودان', unit: 'متر' })).toEqual(['structure', 1]);
    expect(priceCategory({ key: '__excel_A3__factory', title: 'لوله 60*2 — ورق فابریک', unit: 'متر' })).toEqual(['structure', 2]);
    expect(priceCategory({ key: '__excel_A9__factory', title: 'پروفیل 80*80*2 — ورق فابریک', unit: 'متر' })).toEqual(['structure', 3]);
    expect(priceCategory({ key: '__excel_A15', title: 'پیچ با مهره و واشر', unit: 'عدد' })).toEqual(['structure', 5]);
    expect(priceCategory({ key: '__excel_A19', title: 'کرپی یاتاقانی', unit: 'عدد' })).toEqual(['structure', 6]);
  });
  it('assigns every existing catalogue field once with no unclassified fields', () => {
    for (const type of ['factory', 'plated'] as const) {
      const fields = selectedPriceFields([...workbookPrices, ...extraPrices], [], type);
      const sections = groupedPriceFields(fields);
      const keys = sections.flatMap(section => section.groups.flatMap(group => group.fields.map(field => field.key)));
      expect(keys.length).toBe(fields.length);
      expect(new Set(keys).size).toBe(fields.length);
      expect(sections.some(section => section.id === 'other')).toBe(false);
    }
  });
});