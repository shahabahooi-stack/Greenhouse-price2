import { describe, expect, it } from 'vitest';
import { equipmentRecommendations, sizeExhaustFans, sizeHeatingEquipment, standardTankLitres } from './equipment-sizing';
import { calculateQuote, defaultClimate, defaultSelection, type Selection } from './workbook-metrage';
import { quoteProformaAmounts } from './proforma';
import type { Inputs } from './metrage';

// گلخانه ۲۴۰ متر مربعی: ۳ دهانه × ۸ متر عرض × ۱۰ متر طول.
const greenhouse240: Inputs = { spans: 3, width: 8, length: 10, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 3, skylightButterfly: true };
const only = (...ids: (keyof Selection)[]): Selection => Object.fromEntries(Object.keys(defaultSelection).map(id => [id, ids.includes(id as keyof Selection)])) as Selection;

describe('equipment sizing standards', () => {
  it('sizes heating to whole standard burners and furnaces', () => {
    expect(sizeHeatingEquipment(138330)).toEqual({ count: 1, capacityKcal: 150000, totalKcal: 150000 });
    expect(sizeHeatingEquipment(1089356)).toEqual({ count: 3, capacityKcal: 400000, totalKcal: 1200000 });
    expect(sizeHeatingEquipment(600000)).toEqual({ count: 2, capacityKcal: 300000, totalKcal: 600000 });
    expect(sizeHeatingEquipment(0)).toBeNull();
  });
  it('rounds calculated fans up to whole devices and keeps at least one', () => {
    expect(sizeExhaustFans(8.1)).toBe(9);
    expect(sizeExhaustFans(0.93)).toBe(1);
    expect(sizeExhaustFans(1)).toBe(1);
    expect(sizeExhaustFans(0)).toBe(0);
  });
  it('rounds tank volume up to a standard tank size', () => {
    expect(standardTankLitres(2470.5)).toBe(2500);
    expect(standardTankLitres(3700)).toBe(4000);
  });
  it('recommends one 140x140 fan and one 150k burner and furnace for 240 square metres', () => {
    const recs = equipmentRecommendations(greenhouse240, defaultClimate);
    const text = recs.map(rec => rec.detail).join(' | ');
    expect(text).toContain('۱ دستگاه فن اگزاست ۱۴۰×۱۴۰ مارک بیگ پرشین');
    expect(text).toContain('۱ دستگاه مشعل گازی ۱۵۰٬۰۰۰ کیلوکالری مارک گرم ایران');
    expect(text).toContain('۱ دستگاه کوره هوای گرم ۱۵۰٬۰۰۰ کیلوکالری مارک الوند');
    expect(text).toContain('۲۴۰ متر مربع');
  });
  it('puts counted v38 equipment with capacity in the proforma description', () => {
    const quote = calculateQuote(greenhouse240, only('fan', 'cooling', 'heating'), defaultClimate, {}, 0, 'factory');
    const rows = quoteProformaAmounts(quote, undefined, greenhouse240).rows;
    const heating = rows.find(row => row.id === 'heating')?.description ?? '';
    const cooling = rows.find(row => row.id === 'cooling')?.description ?? '';
    expect(heating).toBe('۱ دستگاه مشعل گازی ۳۰۰٬۰۰۰ کیلوکالری مارک گرم ایران و ۱ دستگاه کوره هوای گرم ۳۰۰٬۰۰۰ کیلوکالری مارک الوند');
    expect(cooling).toContain('۱ دستگاه فن اگزاست ۱٫۴×۱٫۴ متر');
    expect(cooling).toContain('۲ دستگاه فن تخلیه سقفی ۱×۱');
    expect(cooling).toContain('پد سلولزی مارک کولان سل');
    expect(cooling).toMatch(/به ارتفاع \S+ متر/);
    expect(cooling).toContain('منبع آب سرمایش');
  });
  it('keeps structure descriptions free of quantities while cooling includes counts', () => {
    const quote = calculateQuote(greenhouse240, only('structure', 'cooling'), defaultClimate, {}, 0, 'factory');
    const rows = quoteProformaAmounts(quote, undefined, greenhouse240).rows;
    const structure = rows.find(row => row.id === 'structure')?.description ?? '';
    const cooling = rows.find(row => row.id === 'cooling')?.description ?? '';
    expect(structure).not.toMatch(/[۰-۹]+ (عدد|متر مربع|کیلو|دستگاه)/);
    expect(structure).toContain('کمان گرد');
    expect(cooling).toContain('فن تخلیه سقفی ۱×۱');
    expect(quote.groups.some(g => g.id === 'fan')).toBe(false);
  });
});
