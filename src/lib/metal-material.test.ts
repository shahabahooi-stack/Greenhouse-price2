import { describe, expect, it } from 'vitest';
import { metalPriceKey, metalQuantity, selectedPriceFields, metalRateKey, pipeWeightKgPerMetre } from './metal-material';
import { calculateQuote, defaultClimate, defaultSelection } from './workbook-metrage';
import type { Inputs } from './metrage';

const p: Inputs = { spans: 6, width: 9, length: 35, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 6, skylightButterfly: true };
describe('factory and plated metal', () => {
  it('shares only identified plated 2mm pipe/profile rates, not 1.5mm or PVC', () => {
    expect(metalRateKey('pipe', 'لوله 60*2', 'plated')).toBe('__metal_plated_2mm');
    expect(metalRateKey('profile', 'پروفیل 70*70*2', 'plated')).toBe('__metal_plated_2mm');
    expect(metalRateKey('pipe', 'لوله 60*1.5', 'plated')).toBe('pipe__plated');
    expect(metalRateKey('pipe', 'لوله 60*2', 'factory')).toBe('pipe__factory');
    expect(selectedPriceFields([{ key: '__excel_A3', title: 'لوله 60*2', unit: 'کیلو' }, { key: '__excel_A9', title: 'پروفیل 80*80*2', unit: 'کیلو' }], [], 'plated').map(f => f.key)).toEqual(['__metal_plated_2mm']);
  });
  it('derives plated kg-per-metre from the nominal pipe dimensions', () => {
    expect(pipeWeightKgPerMetre(42, 2)).toBeCloseTo(1.973, 3);
    expect(pipeWeightKgPerMetre(60, 1.5)).toBeCloseTo(2.164, 3);
    expect(() => pipeWeightKgPerMetre(32, 16)).toThrow(RangeError);
  });
  const catalogue = [{ key: 'pipe', title: 'لوله', unit: 'کیلو' }, { key: 'pvc', title: 'لوله PVC', unit: 'متر' }];
  const metals = [{ key: 'pipe__factory', title: 'لوله فابریک', unit: 'متر' }, { key: 'pipe__plated', title: 'لوله آبکاری', unit: 'کیلو' }, { key: 'pipe__kg_per_metre', title: 'وزن لوله', unit: 'کیلو / متر' }];
  it('asks only for per-metre factory metal prices without changing PVC units', () => {
    expect(selectedPriceFields(catalogue, metals, 'factory')).toEqual([metals[0], catalogue[1]]);
  });
  it('asks for kilogram plated prices and their weight factor without factory rates', () => {
    expect(selectedPriceFields(catalogue, metals, 'plated')).toEqual([metals[1], metals[2], catalogue[1]]);
  });
  it('uses metre prices for inactive catalogue steel pipes and profiles too', () => {
    expect(selectedPriceFields([{ key: '__excel_A4', title: 'لوله 60*1.5', unit: 'کیلو' }], [], 'factory')).toEqual([{ key: '__excel_A4__factory', title: 'لوله 60*1.5 — ورق فابریک', unit: 'متر' }]);
  });
  it('prices factory metal by linear metres', () => {
    expect(metalQuantity(60, 2, 'factory')).toEqual({ qty: 60, unit: 'متر', valid: true });
    // در v38 اسکلت یک قلم کیلویی تجمیعی است: مبلغ = وزن×skeletonKg + ساخت (fabM2×مساحت) داخل همان قلم؛
    // جزئیات متر طول لوله‌ها در فهرست خرید buy می‌آید.
    const q = calculateQuote(p, { ...defaultSelection, cover: false }, defaultClimate, { skeletonKg: 100, fabM2: 0 }, 0, 'factory');
    const skeleton = q.groups[0]?.materials.find(m => m.priceKey === '__v38_skeletonKg');
    expect(skeleton?.unit).toBe('کیلوگرم');
    expect(skeleton?.qty).toBe(8671.9);
    expect(skeleton?.amount).toBe(867190);
    expect(q.v38?.buy.some(b => String(b.title).includes('لوله ۶۰'))).toBe(true);
  });
  it('prices plated metal by kilograms using the workbook weight per metre', () => {
    expect(metalQuantity(60, 2, 'plated')).toEqual({ qty: 120, unit: 'کیلو', valid: true });
    // در v38 حالت آبکاری با galvPct=0.1 روی وزن اسکلت اعمال می‌شود؛ مبلغ قلم = وزن×قیمت + ساخت (با fabM2=0 ساخت حذف می‌شود).
    const q = calculateQuote(p, { ...defaultSelection, cover: false }, defaultClimate, { skeletonKg: 200, fabM2: 0 }, 0, 'plated');
    const skeleton = q.groups[0]?.materials.find(m => m.priceKey === '__v38_skeletonKg');
    expect(skeleton?.unit).toBe('کیلوگرم');
    expect(skeleton?.rate).toBeCloseTo(200, 6);
    expect(skeleton?.amount).toBeCloseTo((skeleton?.qty ?? 0) * 200, 6);
    expect(skeleton?.qty).toBeGreaterThan(8671.9);
    expect(skeleton?.title).toContain('آبکاری');
  });
  it('never reuses rates between modes or invents missing weight factors', () => {
    expect(metalPriceKey('pipe', 'factory')).not.toBe(metalPriceKey('pipe', 'plated'));
    expect(metalQuantity(60, undefined, 'plated').valid).toBe(false);
    // کلیدهای فلزی قدیمی (__factory/__plated) در v38 مصرف نمی‌شوند؛ قیمت اسکلت فقط skeletonKg است.
    const q = calculateQuote(p, { ...defaultSelection, cover: false }, defaultClimate, { __excel_A4__plated: 200 }, 0, 'factory');
    const skeleton = q.groups[0]?.materials.find(m => m.priceKey === '__v38_skeletonKg');
    expect(skeleton?.rate).not.toBe(200);
    expect(q.missing.some(m => m.priceKey === '__v38_skeletonKg')).toBe(true);
  });
});
