import { describe, expect, it } from 'vitest';
import { calculateQuote, defaultClimate, defaultSelection, type Selection, workbookPrices } from './workbook-metrage';
import { quoteProformaAmounts } from './proforma';
import type { Inputs } from './metrage';
import { heatingModel } from './formulas/heating-model';

const p: Inputs = { spans: 6, width: 9, length: 35, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 6, skylightButterfly: true };
const only = (...ids: (keyof Selection)[]): Selection => Object.fromEntries(Object.keys(defaultSelection).map(id => [id, ids.includes(id as keyof Selection)])) as Selection;
describe('owner workbook metrage', () => {
  it('prices gutter by kg and shows two 50 cm rolls for the total gutter length', () => {
    const q = calculateQuote(p, only('structure'), defaultClimate, {}, 0, 'factory');
    const gutter = q.groups.find(g => g.id === 'structure')?.materials.find(m => m.priceKey === '__excel_A13');
    const piecesPerRun = Math.ceil(p.length / 5);
    const effectiveLength = piecesPerRun * 5.1 * (p.spans + 1);
    expect(gutter?.unit).toBe('کیلو');
    expect(gutter?.qty).toBeCloseTo(effectiveLength * 0.02 * 0.785 * 500, 6);
    expect(gutter?.pieces).toEqual([{ length: effectiveLength, count: 2 }]);
    expect(gutter?.sheet).toBeUndefined();
  });
  it('marks connector sheets with their thickness and density for 1x2 m sheet counting', () => {
    const q = calculateQuote(p, only('structure'), defaultClimate, { __sheet_density: 7850 }, 0, 'factory');
    const sheetMaterials = q.groups[0]?.materials.filter(material => /^__sheet_[236]mm$/.test(material.priceKey)) ?? [];
    expect(sheetMaterials.length).toBeGreaterThan(0);
    expect(sheetMaterials.every(material => material.sheet?.density === 7850)).toBe(true);
    expect(sheetMaterials.some(material => material.sheet?.thicknessMm === 2)).toBe(true);
    expect(sheetMaterials.some(material => material.sheet?.thicknessMm === 3)).toBe(true);
  });
  it('reports column piece count with the element length used in calculations', () => {
    for (const type of ['factory', 'plated'] as const) {
      const q = calculateQuote(p, only('structure'), defaultClimate, {}, 0, type);
      const column = q.groups[0]?.materials.find(material => material.title.startsWith('پروفیل ۸۰×۸۰'));
      expect(column?.pieces).toEqual([{ length: 4.7, count: 70 }]);
    }
  });
  it('keeps irrigation unpriced and unresolved until owner formulas arrive', () => {
    const q = calculateQuote(p, only('irrigation'), defaultClimate, {}, 15, 'factory');
    expect(defaultSelection.irrigation).toBe(false);
    expect(q.groups).toEqual([]);
    expect(q.total).toBe(0);
    expect(q.issues.some(issue => issue.includes('متره سیستم آبیاری'))).toBe(true);
    expect(calculateQuote(p, only(), defaultClimate, {}, 15).issues).toEqual([]);
  });
  it('sums all selected materials from two 25m three-span structures for a 50m reverse corridor', () => {
    const inputs = { ...p, spans: 3, length: 50, reverseCorridor: true, corridorWidth: 4 };
    const selected = Object.fromEntries(Object.keys(defaultSelection).map(id => [id, true])) as Selection;
    for (const type of ['factory', 'plated'] as const) {
      const halfInputs = { ...inputs, length: 25, reverseCorridor: false };
      const unpriced = calculateQuote(halfInputs, selected, defaultClimate, {}, 20, type);
      const prices = Object.fromEntries(unpriced.groups.flatMap(g => g.materials).map(m => [m.priceKey, 100]));
      const half = calculateQuote(halfInputs, selected, defaultClimate, prices, 20, type);
      const combined = calculateQuote(inputs, selected, defaultClimate, prices, 20, type);
      expect(combined.groups.filter(g => g.id !== 'corridor').map(g => g.id)).toEqual(half.groups.map(g => g.id));
      for (const group of combined.groups.filter(g => g.id !== 'corridor')) {
        const original = half.groups.find(g => g.id === group.id);
        expect(group.materials.filter(m => !m.id.startsWith('corridor-')).map(m => [m.priceKey, m.qty, m.amount])).toEqual(original?.materials.map(m => [m.priceKey, m.qty * 2, m.amount * 2]));
        const extra = group.materials.filter(m => m.id.startsWith('corridor-')).reduce((sum, m) => sum + m.amount, 0);
        expect(group.base).toBeCloseTo((original?.base ?? 0) * 2 + extra, 8);
        expect(group.amount).toBeCloseTo(group.base * 1.2, 8);
      }
      expect(combined.total).toBeCloseTo(combined.groups.reduce((sum, group) => sum + group.amount, 0), 8);
      expect(combined.squareMetres).toBe(1458);
      expect(combined.groups.find(g => g.id === 'construction')?.materials.find(m => m.priceKey === 'concrete')?.qty).toBe(19.6);
      expect(combined.groups.find(g => g.id === 'construction')?.materials.find(m => m.priceKey === 'blocks')?.qty).toBe(2882);
      expect(quoteProformaAmounts(combined).total).toBe(combined.groups.filter(group => group.id !== 'transport').reduce((sum, group) => sum + Math.round(group.amount * 10), 0));
      expect(combined.issues.some(issue => issue.includes('مصالح اختصاصی کوریدور'))).toBe(false);
      expect(calculateQuote({ ...inputs, corridorWidth: 0 }, selected, defaultClimate, prices, 20, type).issues.some(issue => issue.includes('بیشتر از صفر'))).toBe(true);
    }
  });
  it('restores blocks and concrete as independently selected construction materials', () => {
    const inputs = { ...p, spans: 3, length: 30, covering: false };
    const q = calculateQuote(inputs, only('construction'), defaultClimate, { blocks: 100, concrete: 1000 }, 20);
    expect(q.groups.map(g => g.id)).toEqual(['construction']);
    expect(q.groups[0]?.materials.map(m => [m.priceKey, m.qty])).toEqual([['concrete', 11.5], ['blocks', 1579]]);
    expect(q.total).toBe(203280);
    expect(quoteProformaAmounts(q).rows[0]?.amount).toBe(2032800);
    expect(calculateQuote(inputs, only(), defaultClimate, {}, 0).groups).toEqual([]);
  });
  it('does not include construction concrete in the Iranian structure group', () => {
    const q = calculateQuote({ ...p, structure: 'iranian' }, only('structure', 'construction'), defaultClimate, {}, 0);
    expect(q.groups.find(g => g.id === 'structure')?.materials.some(m => m.priceKey === 'concrete')).toBe(false);
    expect(q.groups.flatMap(g => g.materials).filter(m => m.priceKey === 'concrete')).toHaveLength(1);
  });
  it('calculates only selected items and sends only those to the invoice', () => {
    const q = calculateQuote(p, only('mist'), defaultClimate, {}, 0);
    expect(q.groups.map(g => g.id)).toEqual(['mist']);
    const invoiceRows = quoteProformaAmounts(q).rows;
    expect(invoiceRows.map(r => r.id)).toEqual(['mist']);
    expect(invoiceRows[0]?.description).toContain('نازل');
    expect(invoiceRows[0]?.description).toContain('شلنگ');
    expect(invoiceRows[0]?.description).toContain('۴۲۰');
    expect(invoiceRows[0]?.description).toContain('۴۷۸');
    expect(q.groups[0]?.materials.find(m => m.title === 'تعداد نازل')?.qty).toBe(420);
    expect(q.groups[0]?.materials.find(m => m.title === 'متراژ شلنگ')?.qty).toBe(478);
    expect(calculateQuote(p, only(), defaultClimate, {}, 0).total).toBe(0);
  });
  it('orders structure descriptions by the owner list without printing quantities or weights', () => {
    const q = calculateQuote(p, only('structure'), defaultClimate, {}, 0, 'factory');
    const description = quoteProformaAmounts(q).rows[0]?.description ?? '';
    const ordered = [
      'پروفیل ۸۰ در ۸۰ دو میل پایه‌های گلخانه',
      'پروفیل ۷۰ در ۷۰ دو میل پروفیل‌های نما',
      'لوله ۶۰ یک‌ونیم میل کمان گلخانه',
      'لوله ۶۰ دو میل بادبند نما',
      'پروفیل ۶۰ در ۶۰ دو میل بادبند K و V',
      'لوله ۴۲ دو میل ساپورت',
      'لوله ۴۲ دو میل سرانداز راس',
      'لوله ۳۲ یک‌ونیم میل سرانداز میانی (دو خط)',
      'لوله ۳۲ یک‌ونیم میل دست‌های کمان',
      'لوله ۳۲ دو میل پلاستیک‌کش‌های گلخانه',
      'بست سرستون یک‌طرفه و دوطرفه با ورق سه میل گالوانیزه',
      'ناودانی ۹ خم سطح صاف (۵۰ سانتی‌متر) ضخامت ۲ میل',
    ];
    const positions = ordered.map(item => description.indexOf(item));
    expect(positions.every(position => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(description).toContain('پروفیل ۶۰ در ۶۰ دو میل بادبند K و V');
    expect(description).not.toContain(' کیلو');
    expect(description).not.toContain(' متر ·');
    expect(description).not.toContain('وزن');
    expect(q.groups[0]?.materials.some(material => material.title.startsWith('پروفیل ۶۰×۶۰ ضخامت ۲ میل بادبند K و V'))).toBe(true);
  });
  it('keeps the two 42mm uses and the three 32mm uses as separate metrage rows', () => {
    const q = calculateQuote(p, only('structure'), defaultClimate, {}, 0, 'factory');
    const materials = q.groups[0]?.materials ?? [];
    const byKey = (key: string) => materials.filter(material => material.priceKey === key);
    expect(byKey('__excel_A4__factory').map(material => material.title)).toEqual(['لوله ۶۰ ضخامت ۱٫۵ میل کمان گلخانه — ورق فابریک']);
    expect(byKey('__excel_A3__factory').map(material => material.title)).toEqual(['لوله ۶۰ ضخامت ۲ میل بادبند نما — ورق فابریک']);
    expect(byKey('__excel_structure_pipe42_2__factory').map(material => material.title)).toEqual([
      'لوله ۴۲ ضخامت ۲ میل ساپورت — ورق فابریک',
      'لوله ۴۲ ضخامت ۲ میل سرانداز راس — ورق فابریک',
    ]);
    expect(byKey('__excel_structure_pipe32_15__factory').map(material => material.title)).toEqual([
      'لوله ۳۲ ضخامت ۱٫۵ میل سرانداز میانی (دو خط) — ورق فابریک',
      'لوله ۳۲ ضخامت ۱٫۵ میل دست‌های کمان — ورق فابریک',
    ]);
    expect(byKey('__excel_structure_pipe32_2__factory').map(material => material.title)).toEqual([
      'لوله ۳۲ ضخامت ۲ میل پلاستیک‌کش‌های گلخانه — ورق فابریک',
    ]);
    expect(materials.some(material => ['__excel_A5__factory', '__excel_A6__factory', '__excel_A7__factory'].includes(material.priceKey))).toBe(false);
  });
  it('selects composite profile for all-plastic coverage and U profile with polycarbonate goods for hybrid coverage', () => {
    const standard = calculateQuote(p, only('structure', 'cover'), defaultClimate, {}, 0, 'factory');
    const allPlastic = calculateQuote({ ...p, coveringMaterial: 'plastic-roof-and-walls' }, only('structure', 'cover'), defaultClimate, {}, 0, 'factory');
    const standardProfile = standard.groups.find(group => group.id === 'structure')?.materials.find(material => material.title.startsWith('پروفیل U'));
    const standardCover = standard.groups.find(group => group.id === 'cover')?.materials ?? [];
    const allPlasticMaterials = allPlastic.groups.flatMap(group => group.materials);
    const composite = allPlasticMaterials.find(material => material.title.startsWith('پروفیل ترکیبی'));
    const lockSpring = allPlasticMaterials.find(material => material.title.startsWith('قفل فنر'));
    expect(composite?.qty).toBe(standardProfile?.qty);
    expect(lockSpring?.qty).toBe(composite?.qty);
    expect(lockSpring?.unit).toBe('عدد');
    expect(allPlasticMaterials.some(material => material.title.includes('آلومینیوم'))).toBe(false);
    expect(allPlasticMaterials.some(material => material.title.includes('پلی کربنات'))).toBe(false);
    expect(allPlasticMaterials.some(material => material.priceKey === '__excel_E41' || material.priceKey === '__excel_E42')).toBe(false);
    expect(allPlasticMaterials.some(material => material.title.startsWith('پروفیل U'))).toBe(false);
    expect(allPlasticMaterials.some(material => material.title.includes('پلاستیک‌کش‌های گلخانه'))).toBe(true);
    expect(standardProfile).toBeDefined();
    expect(standardCover.map(material => material.priceKey)).toEqual(expect.arrayContaining([
      '__excel_E40',
      '__excel_E41',
      '__excel_E42',
      '__excel_E43',
    ]));
  });
  it('computes plastic from the arch roof plus perimeter walls only for all-plastic covering', () => {
    const hybrid = calculateQuote(p, only('cover'), defaultClimate, {}, 0, 'factory');
    const plasticWalls = calculateQuote(
      { ...p, coveringMaterial: 'plastic-roof-and-walls' },
      only('cover'),
      defaultClimate,
      {},
      0,
      'factory',
    );
    const hybridMaterials = hybrid.groups.find(group => group.id === 'cover')?.materials ?? [];
    const plasticWallMaterials = plasticWalls.groups.find(group => group.id === 'cover')?.materials ?? [];
    const plasticKg = (quote: typeof hybrid) => quote.groups.find(group => group.id === 'cover')?.materials.find(material => material.title === 'وزن پلاستیک کل')?.qty;
    const roofArea = 10 * p.length * p.spans;
    const perimeter = 2 * (p.length + p.spans * p.width);
    expect(hybridMaterials.some(material => material.title.includes('پلی کربنات'))).toBe(true);
    expect(plasticKg(hybrid)).toBeCloseTo(roofArea * 0.24 * 1.1, 6);
    expect(plasticWallMaterials.some(material => material.title.includes('پلی کربنات'))).toBe(false);
    expect(plasticKg(plasticWalls)).toBeCloseTo((roofArea + perimeter * p.columnHeight) * 0.24 * 1.1, 6);
    expect(plasticWalls.issues.some(issue => issue.includes('متره پوشش پلاستیکی بدنه'))).toBe(false);
    const description = quoteProformaAmounts(plasticWalls, 'plastic-roof-and-walls').rows[0]?.description ?? '';
    expect(description).toContain('پلاستیک سقف و بدنه');
    expect(description).not.toContain('نیازمند تعیین رابطه');
    expect(quoteProformaAmounts(hybrid, 'plastic-roof-polycarbonate-walls').rows[0]?.description)
      .toContain('پلاستیک سقف');
  });
  it('keeps plastic quantity unchanged whether or not cooling, ventilation and roll-up are selected', () => {
    const plastic = (...ids: (keyof Selection)[]) => calculateQuote(p, only('cover', ...ids), defaultClimate, {}, 0, 'factory')
      .groups.find(group => group.id === 'cover')?.materials.find(material => material.title === 'وزن پلاستیک کل')?.qty;
    const base = plastic();
    expect(base).toBeGreaterThan(0);
    expect(plastic('cooling')).toBe(base);
    expect(plastic('fan')).toBe(base);
    expect(plastic('rollup')).toBe(base);
    expect(plastic('cooling', 'fan', 'rollup')).toBe(base);
    for (const selection of [only('cover'), only('cover', 'cooling', 'fan', 'rollup')]) {
      const q = calculateQuote(p, selection, defaultClimate, {}, 0, 'factory');
      expect(q.issues.some(issue => issue.includes('محل پد و فن'))).toBe(false);
    }
  });
  it('rounds heating energy up to whole standard burners and furnaces', () => {
    const q = calculateQuote(p, only('heating'), defaultClimate, {}, 0);
    expect(q.groups[0]?.materials[0]?.qty).toBe(3);
    expect(q.groups[0]?.materials[0]?.title).toContain('۴۰۰٬۰۰۰');
    const ordinary = calculateQuote(p, only('heating'), { ...defaultClimate, heatingMode: 'ordinary' }, {}, 0);
    expect(ordinary.groups[0]?.materials[0]?.qty).toBe(3);
    expect(ordinary.groups[0]?.materials[0]?.title).toContain('۳۰۰٬۰۰۰');
  });
  it('keeps workbook fractional pad quantities and rounds fans to whole devices', () => {
    const q = calculateQuote(p, only('fan', 'cooling'), defaultClimate, {}, 0);
    expect(q.groups.find(g => g.id === 'cooling')?.materials.find(m => m.title === 'فن اگزاست ۱۴۰×۱۴۰')?.qty).toBe(9);
    expect(q.diagnostics.padArea).toBe(81);
    expect(q.diagnostics.tankLitres).toBe(2470.5);
  });
  it('puts one 1x1 exhaust fan and one 60 circulation fan per span in the ventilation item', () => {
    const q = calculateQuote(p, only('fan', 'cooling'), defaultClimate, {}, 0);
    const fan = q.groups.find(g => g.id === 'fan')?.materials ?? [];
    expect(fan.map(m => [m.title, m.qty])).toEqual([['فن اگزاست ۱×۱ بالای قوس', p.spans], ['فن سیرکوله ۶۰', p.spans]]);
    expect(fan.map(m => m.priceKey)).toEqual(['__excel_E10', '__fan_circulation_60']);
    expect(q.groups.find(g => g.id === 'cooling')?.materials.some(m => m.title.includes('۱۴۰×۱۴۰'))).toBe(true);
  });
  it('never drops the 140x140 fan count to zero, even where the old workbook had no rule', () => {
    const cases: [number, number, number][] = [[29, 50, 3.8], [30, 50, 3.8], [26, 47, 3.8], [26, 50, 6], [26, 45, 6.5]];
    for (const [length, light, temperatureRise] of cases) {
      const q = calculateQuote({ ...p, length }, only('cooling'), { ...defaultClimate, light, temperatureRise }, {}, 0);
      const qty = q.groups.find(g => g.id === 'cooling')?.materials.find(m => m.title.includes('۱۴۰×۱۴۰'))?.qty ?? 0;
      expect(qty, `length ${length}, light ${light}, rise ${temperatureRise}`).toBeGreaterThan(0);
    }
  });
  it('treats outside temperature continuously from -12 to -20 in heating energy', () => {
    const energy = (outsideTemperature: number) => heatingModel({ length: p.length, totalWidth: p.spans * p.width, coverType: 'پلاستیک', outsideTemperature, burnerPower: 300000 }).requiredEnergy;
    const q = [-12, -13, -14, -15, -16, -17, -18, -19, -20].map(energy);
    for (let i = 1; i < q.length; i++) expect(q[i]!).toBeGreaterThan(q[i - 1]!);
    expect(energy(-14)).toBeCloseTo(1089356.0832, 6);
  });
  it('includes installation but excludes transport from the invoice while retaining both in metrage', () => {
    const prices = { __excel_I17: 100, __excel_I18: 200 };
    const q = calculateQuote(p, only('installation', 'transport'), defaultClimate, prices, 25);
    expect(q.groups.map(g => g.amount)).toEqual([236250, 472500]);
    expect(q.total).toBe(708750);
    expect(quoteProformaAmounts(q).rows.map(r => r.id)).toEqual(['installation']);
    expect(quoteProformaAmounts(q).rows.map(r => r.amount)).toEqual([2362500]);
    expect(quoteProformaAmounts(q).total).toBe(2362500);
  });
  it('does not use saved spreadsheet prices as current prices', () => {
    const q = calculateQuote(p, only('mist'), defaultClimate, {}, 15);
    expect(q.total).toBe(0);
    expect(q.missing.length).toBeGreaterThan(0);
    expect(workbookPrices.some(row => row.key === '__excel_I3')).toBe(true);
  });
  it('retains fixed mist installation amount instead of inventing area multiplication', () => {
    const q = calculateQuote(p, only('mist'), defaultClimate, { __excel_I14: 400000 }, 0);
    expect(q.groups[0]?.materials.find(m => m.priceKey === '__excel_I14')?.amount).toBe(400000);
  });
});