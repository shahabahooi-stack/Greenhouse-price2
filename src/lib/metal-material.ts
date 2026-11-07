export type MetalType = 'factory' | 'plated';
export const metalLabels: Record<MetalType, string> = { factory: 'ورق فابریک', plated: 'آبکاری‌شده' };

export function metalQuantity(metres: number, kgPerMetre: number | undefined, type: MetalType) {
  if (type === 'factory') return { qty: metres, unit: 'متر', valid: true };
  if (kgPerMetre === undefined || !Number.isFinite(kgPerMetre) || kgPerMetre <= 0) return { qty: 0, unit: 'کیلو', valid: false };
  return { qty: metres * kgPerMetre, unit: 'کیلو', valid: true };
}
export const metalPriceKey = (base: string, type: MetalType) => `${base}__${type}`;
export const metalWeightKey = (base: string) => `${base}__kg_per_metre`;