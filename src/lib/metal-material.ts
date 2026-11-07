export type MetalType = 'factory' | 'plated';
export const metalLabels: Record<MetalType, string> = { factory: 'ورق فابریک', plated: 'آبکاری‌شده' };

export function metalQuantity(metres: number, kgPerMetre: number | undefined, type: MetalType) {
  if (type === 'factory') return { qty: metres, unit: 'متر', valid: true };
  if (kgPerMetre === undefined || !Number.isFinite(kgPerMetre) || kgPerMetre <= 0) return { qty: 0, unit: 'کیلو', valid: false };
  return { qty: metres * kgPerMetre, unit: 'کیلو', valid: true };
}
export const metalPriceKey = (base: string, type: MetalType) => `${base}__${type}`;
export const metalWeightKey = (base: string) => `${base}__kg_per_metre`;

export interface PriceField { key: string; title: string; unit: string }
export function selectedPriceFields(catalogue: PriceField[], metals: PriceField[], type: MetalType): PriceField[] {
  const metalBases = new Set(metals.filter(f => /__(factory|plated)$/.test(f.key)).map(f => f.key.replace(/__(factory|plated)$/, '')));
  return [...catalogue.filter(f => !metalBases.has(f.key)), ...metals]
    .filter(f => !/__(factory|plated)$/.test(f.key) || f.key.endsWith(`__${type}`))
    .filter(f => type === 'plated' || !f.key.endsWith('__kg_per_metre'))
    .filter((f, i, fields) => fields.findIndex(other => other.key === f.key) === i);
}