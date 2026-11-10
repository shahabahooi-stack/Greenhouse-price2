export type MetalType = 'factory' | 'plated';
export const metalLabels: Record<MetalType, string> = { factory: 'ورق فابریک', plated: 'آبکاری‌شده' };

export function pipeWeightKgPerMetre(outerDiameterMm: number, wallThicknessMm: number, densityKgPerCubicMetre = 7850) {
  if (![outerDiameterMm, wallThicknessMm, densityKgPerCubicMetre].every(Number.isFinite)
    || outerDiameterMm <= 0 || wallThicknessMm <= 0 || outerDiameterMm <= wallThicknessMm * 2 || densityKgPerCubicMetre <= 0) {
    throw new RangeError('Pipe dimensions and density must be finite and positive.');
  }
  const outerDiameter = outerDiameterMm / 1000;
  const innerDiameter = (outerDiameterMm - 2 * wallThicknessMm) / 1000;
  return Math.PI / 4 * (outerDiameter ** 2 - innerDiameter ** 2) * densityKgPerCubicMetre;
}

export function metalQuantity(metres: number, kgPerMetre: number | undefined, type: MetalType) {
  if (type === 'factory') return { qty: metres, unit: 'متر', valid: true };
  if (kgPerMetre === undefined || !Number.isFinite(kgPerMetre) || kgPerMetre <= 0) return { qty: 0, unit: 'کیلو', valid: false };
  return { qty: metres * kgPerMetre, unit: 'کیلو', valid: true };
}
export const metalPriceKey = (base: string, type: MetalType) => `${base}__${type}`;
export const metalWeightKey = (base: string) => `${base}__kg_per_metre`;
export const platedTwoMmKey = '__metal_plated_2mm';
export const platedTwoMmField = { key: platedTwoMmKey, title: 'نرخ کارخانه لوله و پروفیل آبکاری‌شده ضخامت ۲ میل', unit: 'کیلو' };
export function metalRateKey(base: string, title: string, type: MetalType): string {
  const normalized = title.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).trim();
  const twoMm = /(?:\*|×)\s*2(?:\s|$)/.test(normalized) || /ضخامت\s*2(?:\s|$)/.test(normalized);
  return type === 'plated' && /لوله|پروفیل/.test(normalized) && twoMm ? platedTwoMmKey : metalPriceKey(base, type);
}

export interface PriceField { key: string; title: string; unit: string }
export function selectedPriceFields(catalogue: PriceField[], metals: PriceField[], type: MetalType): PriceField[] {
  const metalBases = new Set(metals.filter(f => /__(factory|plated)$/.test(f.key)).map(f => f.key.replace(/__(factory|plated)$/, '')));
  const catalogueFields = catalogue.map(f => {
    const rollupBase = f.key === '__excel_E20' ? '__rollup_pipe_2' : f.key === '__excel_E21' ? '__rollup_pipe_15' : undefined;
    const isSteel = /^__excel_A([3-9]|10|11|14)$/.test(f.key) || rollupBase !== undefined;
    if (!isSteel) return f;
    const base = rollupBase ?? f.key;
    return { key: metalPriceKey(base, type), title: `${f.title} — ${metalLabels[type]}`, unit: type === 'factory' ? 'متر' : 'کیلو' };
  });
  return [...metals, ...catalogueFields.filter(f => !metalBases.has(f.key))]
    .filter(f => !/__(factory|plated)$/.test(f.key) || f.key.endsWith(`__${type}`))
    .filter(f => type === 'plated' || !f.key.endsWith('__kg_per_metre'))
    .map(f => type === 'plated' && f.key.endsWith('__plated') && metalRateKey(f.key.replace(/__plated$/, ''), f.title, type) === platedTwoMmKey ? platedTwoMmField : f)
    .filter((f, i, fields) => fields.findIndex(other => other.key === f.key) === i);
}