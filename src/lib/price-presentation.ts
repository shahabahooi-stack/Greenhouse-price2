import type { Structure } from './metrage';

// Stored prices and metrage remain in toman; only presentation uses thousand toman.
export const toThousandToman = (toman: number) => toman / 1000;
export const fromThousandToman = (value: number) => value * 1000;
// درصد نصب (installPct) پول نیست و نباید در هزار ضرب/تقسیم شود.
export const isPriceValue = (key: string) => key !== '__profit' && key !== '__sheet_density' && !key.endsWith('__kg_per_metre') && !key.endsWith('installPct');
export const priceInputValue = (key: string, value: number) => isPriceValue(key) ? toThousandToman(value) : value;
export const storedPriceValue = (key: string, value: number) => isPriceValue(key) ? fromThousandToman(value) : value;
export function iranianPriceFields<T>(structure: Structure, fields: T[]): T[] {
  return structure === 'iranian' ? fields : [];
}
