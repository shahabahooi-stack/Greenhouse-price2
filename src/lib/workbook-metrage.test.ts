import { describe, expect, it } from 'vitest';
import { calculateQuote, defaultClimate, defaultSelection, type Selection, workbookPrices } from './workbook-metrage';
import { quoteProformaAmounts } from './proforma';
import { purchaseItems } from './purchase-list';
import type { Inputs } from './metrage';
import { heatingModel } from './formulas/heating-model';

const p: Inputs = { spans: 6, width: 9, length: 35, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 6, skylightButterfly: true };
const only = (...ids: (keyof Selection)[]): Selection => Object.fromEntries(Object.keys(defaultSelection).map(id => [id, ids.includes(id as keyof Selection)])) as Selection;
// در v38 اسکلت یک قلم تجمیعی کیلویی است؛ جزئیات لوله/پروفیل/ورق در فهرست خرید (buy) و نقشه برش ورق (meta.sheetCut) می‌آید.
const skeletonBuy = (q: ReturnType<typeof calculateQuote>) => (q.v38?.buy ?? []).filter(b => String((b as { sec?: unknown }).sec) === 'skeleton');

describe('owner workbook metrage (v38)', () => {
  it('prices the skeleton as one galvanized kg item and splits pipes, sheets and bolts in the buy list', () => {
    const q = calculateQuote(p, only('structure'), defaultClimate, {}, 0, 'factory');
    const structure = q.groups.find(g => g.id === 'structure');
    expect(structure?.materials).toHaveLength(1);
    const skeleton = structure?.materials[0];
    expect(skeleton?.priceKey).toBe('__v38_skeletonKg');
    expect(skeleton?.unit).toBe('کیلوگرم');
    expect(skeleton?.qty).toBe(8671.9);
    // ساخت پیش‌فرض صفر است (اکسل B15 خالی): مبلغ قلم = وزن × نرخ کیلویی پیش‌فرض
    expect(skeleton?.amount).toBe(1430863500);
    const buy = skeletonBuy(q);
    const titles = buy.map(b => String(b.title));
    expect(titles.some(t => t.includes('کمان گرد') && t.includes('۶۰×۱٫۵'))).toBe(true);
    expect(titles.some(t => t.includes('ساپورت ۴۲×۲'))).toBe(true);
    expect(titles.some(t => t.includes('دستک کمان ۳۲×۱٫۵'))).toBe(true);
    expect(titles.some(t => t.includes('ناودان'))).toBe(true);
    expect(q.v38?.buyTotal).toBeGreaterThan(0);
    const sheetCut = (q.v38?.meta as { sheetCut?: { name: string }[] }).sheetCut ?? [];
    expect(sheetCut.length).toBeGreaterThan(0);
    expect(sheetCut.some(s => s.name.includes('بست'))).toBe(true);
  });
  it('counts gutter in the weight statistics from the v38 engine', () => {
    const q = calculateQuote(p, only('structure'), defaultClimate, {}, 0, 'factory');
    const weight = (q.v38?.meta as { weight?: Record<string, number> }).weight ?? {};
    expect(weight.gutter).toBeGreaterThan(0);
    expect(weight.cols).toBeGreaterThan(0);
    expect(q.v38?.buy.some(b => String(b.title).includes('ناودان'))).toBe(true);
  });
  it('reports column count from the buy list instead of separate profile rows', () => {
    const q = calculateQuote(p, only('structure'), defaultClimate, {}, 0, 'factory');
    const columnBuy = (q.v38?.buy ?? []).find(b => String(b.title).includes('پروفیل پایه اصلی'));
    expect(columnBuy).toBeDefined();
    expect(Number(columnBuy?.qty)).toBeGreaterThan(0);
    expect(q.groups[0]?.materials.every(m => !m.title.startsWith('پروفیل ۸۰×۸۰'))).toBe(true);
  });
  it('keeps irrigation unpriced and unresolved until owner formulas arrive', () => {
    const q = calculateQuote(p, only('irrigation'), defaultClimate, {}, 15, 'factory');
    expect(defaultSelection.irrigation).toBe(false);
    expect(q.groups).toEqual([]);
    expect(q.total).toBe(0);
    expect(q.issues.some(issue => issue.includes('متره سیستم آبیاری'))).toBe(true);
    expect(calculateQuote(p, only(), defaultClimate, {}, 15).issues).toEqual([]);
  });
  it('uses a 49m real length for a 50m reverse corridor with floored halves', () => {
    const inputs: Inputs = { ...p, spans: 3, length: 50, reverseCorridor: true, corridorWidth: 4 };
    const selected = Object.fromEntries(Object.keys(defaultSelection).map(id => [id, true])) as Selection;
    const combined = calculateQuote(inputs, selected, defaultClimate, {}, 20, 'factory');
    // عرض ۴: نیم‌طول‌ها INT((۵۰-۴)/۲)=۲۳ ← طول واقعی ۵۰ (۲۳+۴+۲۳)
    expect(combined.squareMetres).toBe(1350);
    expect(combined.diagnostics.corridorRealLength).toBe(50);
    expect(combined.groups.some(g => g.id === 'corridor')).toBe(false);
    expect(combined.groups.flatMap(g => g.materials).some(m => m.title.includes('کوریدور'))).toBe(true);
    expect(combined.issues.some(issue => issue.includes('مصالح اختصاصی کوریدور'))).toBe(false);
    expect(combined.issues.some(issue => issue.includes('منتظر تعریف'))).toBe(false);
    expect(quoteProformaAmounts(combined).total).toBe(combined.groups.filter(group => group.id !== 'transport').reduce((sum, group) => sum + Math.round(group.amount * 10), 0));
    expect(calculateQuote({ ...inputs, corridorWidth: 0 }, selected, defaultClimate, {}, 20, 'factory').issues.some(issue => issue.includes('بیشتر از صفر'))).toBe(true);
    // کوریدور ۵۰×۵ استاندارد: طول واقعی ۴۹ متر (۲۲+۵+۲۲)
    const standard = calculateQuote({ ...inputs, corridorWidth: 5 }, only('structure', 'cover', 'cooling', 'heating', 'construction', 'installation'), defaultClimate, {}, 15, 'factory');
    expect(standard.diagnostics.corridorRealLength).toBe(49);
    expect(standard.squareMetres).toBe(1323);
    expect(standard.groups.find(g => g.id === 'construction')?.materials.find(m => m.priceKey === 'blocks')?.qty).toBe(2575);
  });
  it('restores concrete, cement, sand and blocks as independently selected construction materials', () => {
    const inputs: Inputs = { ...p, spans: 3, length: 30, covering: false };
    const q = calculateQuote(inputs, only('construction'), defaultClimate, { blocks: 100, concrete: 1000 }, 20);
    expect(q.groups.map(g => g.id)).toEqual(['construction']);
    const byKey = (key: string) => q.groups[0]?.materials.find(m => m.priceKey === key);
    expect(byKey('concrete')?.qty).toBe(15.68);
    expect(byKey('blocks')?.qty).toBe(1425);
    expect(byKey('__v38_cementBag')?.qty).toBe(1540);
    expect(byKey('__v38_sandKg')?.qty).toBe(6417);
    expect(q.total).toBe(39369096);
    expect(quoteProformaAmounts(q).rows[0]?.amount).toBe(393690960);
    expect(calculateQuote(inputs, only(), defaultClimate, {}, 0).groups).toEqual([]);
  });
  it('does not include construction concrete in the Iranian structure group', () => {
    const q = calculateQuote({ ...p, structure: 'iranian' }, only('structure', 'construction'), defaultClimate, {}, 0);
    expect(q.groups.find(g => g.id === 'structure')?.materials.some(m => m.priceKey === 'concrete')).toBe(false);
    // در v38 فونداسیون پایه‌های ایرانی داخل قلم اسکلت است و گروه مصالح فقط سیمان/ماسه/بلوک دیوار می‌دهد.
    expect(q.groups.flatMap(g => g.materials).filter(m => m.priceKey === 'concrete')).toHaveLength(0);
    expect(q.groups.find(g => g.id === 'construction')?.materials.map(m => m.priceKey)).toEqual(expect.arrayContaining(['__v38_cementBag', '__v38_sandKg', 'blocks']));
  });
  it('calculates only selected fogger items and sends only those to the invoice', () => {
    const q = calculateQuote(p, only('mist'), defaultClimate, {}, 0);
    expect(q.groups.map(g => g.id)).toEqual(['mist']);
    const invoiceRows = quoteProformaAmounts(q).rows;
    expect(invoiceRows.map(r => r.id)).toEqual(['mist']);
    expect(invoiceRows[0]?.description).toContain('نازل');
    const fogger = q.groups[0]?.materials ?? [];
    expect(fogger.find(m => m.priceKey === '__v38_fogNozzle')?.qty).toBe(504);
    // پمپ انتخابی موتور بر مبنای دبی ۲۰ لیتر/دقیقه است (نه حدس از توان اسبِ عنوان)
    expect(fogger.find(m => m.priceKey === '__v38_fogPump20')?.qty).toBe(1);
    expect(fogger.find(m => m.priceKey === '__v38_fogPump20')?.rate).toBe(198000000);
    expect(calculateQuote(p, only(), defaultClimate, {}, 0).total).toBe(0);
  });
  it('describes the single skeleton item from the engine description without quantities or weights', () => {
    const q = calculateQuote(p, only('structure'), defaultClimate, {}, 0, 'factory');
    const description = quoteProformaAmounts(q).rows[0]?.description ?? '';
    expect(description).toContain('کمان گرد');
    expect(description).toContain('ناودان ورق ۲ میل');
    expect(description).not.toContain(' کیلو');
    expect(description).not.toContain('وزن');
    expect(q.groups[0]?.materials).toHaveLength(1);
    expect(q.groups[0]?.materials[0]?.title).toContain('اسکلت گالوانیزه اسپانیایی');
  });
  it('keeps the detailed pipe rows in the v38 buy list, not as separate proforma rows', () => {
    const q = calculateQuote(p, only('structure'), defaultClimate, {}, 0, 'factory');
    const buyTitles = (q.v38?.buy ?? []).map(b => String(b.title));
    expect(buyTitles.some(t => t.includes('ساپورت ۴۲×۲'))).toBe(true);
    expect(buyTitles.some(t => t.includes('سرانداز میانی ۳۲×۱٫۵'))).toBe(true);
    expect(q.groups[0]?.materials).toHaveLength(1);
    const purchased = purchaseItems(q);
    expect(purchased.some(item => item.title.includes('کمان گرد'))).toBe(true);
    expect(purchased.some(item => item.title.includes('ناودان'))).toBe(true);
  });
  it('uses H/U galvanized profiles for all-plastic and aluminium profiles for polycarbonate walls in v38', () => {
    const allPlastic = calculateQuote({ ...p, coveringMaterial: 'plastic-roof-and-walls' }, only('cover'), defaultClimate, {}, 0, 'factory');
    const allPlasticMaterials = allPlastic.groups.flatMap(group => group.materials);
    expect(allPlasticMaterials.some(m => m.title.includes('پروفیل H گالوانیزه'))).toBe(true);
    expect(allPlasticMaterials.some(m => m.title.includes('پلی‌کربنات دوجداره شفاف'))).toBe(false);
    expect(allPlasticMaterials.find(m => m.title.includes('پلاستیک گلخانه‌ای'))?.priceKey).toBe('__v38_plasticM2');
    const hybrid = calculateQuote(p, only('cover'), defaultClimate, {}, 0, 'factory');
    const hybridMaterials = hybrid.groups.flatMap(group => group.materials);
    expect(hybridMaterials.some(m => m.title.includes('شیت پلی‌کربنات'))).toBe(true);
    expect(hybridMaterials.some(m => m.title.includes('پروفیل آلومینیوم H'))).toBe(true);
    expect(hybridMaterials.some(m => m.title.includes('پروفیل U گالوانیزه'))).toBe(true);
  });
  it('computes plastic by square metres (list 1/list 2) instead of kg', () => {
    const hybrid = calculateQuote(p, only('cover'), defaultClimate, {}, 0, 'factory');
    const plasticWalls = calculateQuote({ ...p, coveringMaterial: 'plastic-roof-and-walls' }, only('cover'), defaultClimate, {}, 0, 'factory');
    const hybridPlastic = hybrid.groups.find(group => group.id === 'cover')?.materials.find(m => m.title.includes('پلاستیک گلخانه‌ای'));
    const wallPlastic = plasticWalls.groups.find(group => group.id === 'cover')?.materials.find(m => m.title.includes('پلاستیک گلخانه‌ای'));
    expect(hybridPlastic?.unit).toBe('مترمربع');
    expect(hybridPlastic?.qty).toBe(2376);
    expect(wallPlastic?.qty).toBe(3304);
    expect(hybrid.diagnostics.plasticBuyArea).toBe(2376);
    expect(plasticWalls.diagnostics.plasticBuyArea).toBe(3304);
    expect(hybrid.groups.find(group => group.id === 'cover')?.materials.some(m => m.title === 'وزن پلاستیک کل')).toBe(false);
  });
  it('keeps plastic quantity unchanged whether or not cooling, ventilation and roll-up are selected', () => {
    const plastic = (...ids: (keyof Selection)[]) => calculateQuote(p, only('cover', ...ids), defaultClimate, {}, 0, 'factory')
      .groups.find(group => group.id === 'cover')?.materials.find(m => m.title.includes('پلاستیک گلخانه‌ای'))?.qty;
    const base = plastic();
    expect(base).toBe(2376);
    expect(plastic('cooling')).toBe(base);
    expect(plastic('fan')).toBe(base);
    expect(plastic('rollup')).toBe(base);
    expect(plastic('cooling', 'fan', 'rollup')).toBe(base);
  });
  it('sizes heating at -15C to whole 300,000 kcal/h furnaces with GNG 90-3 burners', () => {
    expect(defaultClimate.outsideTemperature).toBe(-15);
    const q = calculateQuote(p, only('heating'), defaultClimate, {}, 0);
    expect(q.diagnostics.heatingWatts).toBe(547770);
    expect(q.diagnostics.heatingKcal).toBe(471082);
    expect(q.diagnostics.furnaceCount).toBe(3);
    const furnace = q.groups[0]?.materials.find(m => m.priceKey === '__excel_furnace' && m.title.includes('کوره'));
    expect(furnace?.qty).toBe(3);
    expect(furnace?.title).toContain('۳۰۰٬۰۰۰');
    expect(q.groups[0]?.materials.find(m => m.priceKey === '__excel_burner')?.qty).toBe(3);
    const small = calculateQuote({ ...p, spans: 3, length: 10 }, only('heating'), { ...defaultClimate, burnerPower: 250000 }, {}, 0);
    expect(small.groups[0]?.materials.find(m => m.priceKey === '__excel_furnace' && m.title.includes('کوره'))?.qty).toBe(1);
  });
  it('auto-proposes pad height and area with two proposals instead of manual input', () => {
    const q = calculateQuote(p, only('cooling'), defaultClimate, {}, 0);
    expect(q.diagnostics.padHeight).toBe(1.2);
    expect(q.diagnostics.padArea).toBe(64.8);
    expect(q.diagnostics.padProposals).toHaveLength(2);
    expect(q.diagnostics.padProposals?.[0]).toMatchObject({ height: 1.2, area: 64.8, applied: true });
    expect(q.diagnostics.padProposals?.[1]).toMatchObject({ height: 1.5, area: 81, applied: false });
    expect(q.diagnostics.tankLitres).toBeGreaterThan(0);
    expect(q.diagnostics.tankSize).toBeGreaterThan(0);
    const applied = calculateQuote(p, only('cooling'), defaultClimate, {}, 0, 'factory', { padProposalHeight: 1.5 });
    expect(applied.diagnostics.padHeight).toBe(1.5);
    expect(applied.diagnostics.padArea).toBe(81);
  });
  it('puts whole 1.4x1.4 exhaust fans and roof fans inside cooling, with no separate fan group', () => {
    const q = calculateQuote(p, only('fan', 'cooling'), defaultClimate, {}, 0);
    expect(q.groups.some(g => g.id === 'fan')).toBe(false);
    const cooling = q.groups.find(g => g.id === 'cooling')?.materials ?? [];
    expect(cooling.find(m => m.priceKey === '__excel_E9')?.qty).toBe(7);
    expect(cooling.find(m => m.priceKey === '__excel_E10')?.qty).toBe(3);
    expect(cooling.find(m => m.priceKey === '__excel_E3')?.qty).toBe(64.8);
    expect(cooling.find(m => m.priceKey === '__excel_E7')?.qty).toBe(1);
  });
  it('never drops the 1.4x1.4 fan count to zero, even where the old workbook had no rule', () => {
    const cases: [number, number, number][] = [[29, 50, 3.8], [30, 50, 3.8], [26, 47, 3.8], [26, 50, 6], [26, 45, 6.5]];
    for (const [length, light, temperatureRise] of cases) {
      const q = calculateQuote({ ...p, length }, only('cooling'), { ...defaultClimate, light, temperatureRise }, {}, 0);
      const qty = q.groups.find(g => g.id === 'cooling')?.materials.find(m => m.priceKey === '__excel_E9')?.qty ?? 0;
      expect(qty, `length ${length}, light ${light}, rise ${temperatureRise}`).toBeGreaterThan(0);
    }
  });
  it('treats outside temperature continuously from -12 to -20 in heating energy', () => {
    const energy = (outsideTemperature: number) => heatingModel({ length: p.length, totalWidth: p.spans * p.width, coverType: 'پلاستیک', outsideTemperature, burnerPower: 300000 }).requiredEnergy;
    const q = [-12, -13, -14, -15, -16, -17, -18, -19, -20].map(energy);
    for (let i = 1; i < q.length; i++) expect(q[i]!).toBeGreaterThan(q[i - 1]!);
    expect(energy(-14)).toBeCloseTo(1089356.0832, 6);
  });
  it('charges installation as 18% of selected items only, with no separate transport row', () => {
    const q = calculateQuote(p, only('structure', 'installation', 'transport'), defaultClimate, {}, 0);
    expect(q.groups.map(g => g.id)).toEqual(['structure', 'installation']);
    const install = q.groups.find(g => g.id === 'installation');
    expect(install?.materials[0]?.priceKey).toBe('__v38_installPct');
    expect(install?.materials[0]?.qty).toBe(18);
    expect(install?.base).toBe(283311270);
    expect(q.v38?.installPerM2).toBeGreaterThan(0);
    expect(quoteProformaAmounts(q).rows.map(r => r.id)).toEqual(['structure', 'installation']);
    expect(q.issues.some(issue => issue.includes('داخل مبلغ هر قلم'))).toBe(true);
    const installOnly = calculateQuote(p, only('installation'), defaultClimate, {}, 0);
    expect(installOnly.total).toBe(0);
    expect(installOnly.v38?.installAmount).toBe(0);
    // سود روی گروه نصب هم مثل بقیه گروه‌ها اعمال می‌شود.
    const withProfit = calculateQuote(p, only('structure', 'installation'), defaultClimate, {}, 25);
    expect(withProfit.groups.find(g => g.id === 'installation')?.amount).toBe(283311270 * 1.25);
  });
  it('shows v38 default prices with missing flags instead of zero totals', () => {
    const q = calculateQuote(p, only('mist'), defaultClimate, {}, 15);
    expect(q.total).toBeGreaterThan(0);
    expect(q.missing.length).toBeGreaterThan(0);
    expect(workbookPrices.some(row => row.key === '__excel_I3')).toBe(true);
    const priced = calculateQuote(p, only('mist'), defaultClimate, { fogNozzle: 100 }, 0);
    expect(priced.groups[0]?.materials.find(m => m.priceKey === '__v38_fogNozzle')?.rate).toBe(100);
    expect(priced.missing.some(m => m.priceKey === '__v38_fogNozzle')).toBe(false);
  });
  it('translates legacy saved prices to v38 semantic prices', () => {
    const q = calculateQuote(p, only('heating', 'cooling'), defaultClimate, { __excel_burner: 111, __excel_furnace: 222, __excel_E3: 333 }, 0);
    const heating = q.groups.find(g => g.id === 'heating')?.materials ?? [];
    expect(heating.find(m => m.priceKey === '__excel_burner')?.rate).toBe(111);
    expect(heating.find(m => m.priceKey === '__excel_furnace' && m.title.includes('کوره'))?.rate).toBe(222);
    expect(q.groups.find(g => g.id === 'cooling')?.materials.find(m => m.priceKey === '__excel_E3')?.rate).toBe(333);
    expect(q.missing.some(m => m.priceKey === '__excel_burner')).toBe(false);
  });
  it('has no fixed mist installation row in v38', () => {
    const q = calculateQuote(p, only('mist'), defaultClimate, { __excel_I14: 400000 }, 0);
    expect(q.groups[0]?.materials.some(m => m.priceKey === '__excel_I14')).toBe(false);
  });
  it('applies prices entered through the UI display keys to the engine amount', () => {
    const base = calculateQuote(p, only('structure'), defaultClimate, {}, 0, 'factory');
    const byDisplay = calculateQuote(p, only('structure'), defaultClimate, { __v38_skeletonKg: 1000 }, 0, 'factory');
    const bySemantic = calculateQuote(p, only('structure'), defaultClimate, { skeletonKg: 1000 }, 0, 'factory');
    expect(byDisplay.total).toBe(bySemantic.total);
    expect(byDisplay.total).not.toBe(base.total);
    expect(byDisplay.missing.some(m => m.priceKey === '__v38_skeletonKg')).toBe(false);
    // کلید قدیمی __excel_A3 نرخ «لوله ۶۰×۲» به تومان/کیلو است، نه نرخ کل اسکلت؛ نباید به‌عنوان skeletonKg مصرف شود.
    const byLegacy = calculateQuote(p, only('structure'), defaultClimate, { __excel_A3: 1000 }, 0, 'factory');
    expect(byLegacy.total).toBe(base.total);
    expect(byLegacy.missing.some(m => m.priceKey === '__v38_skeletonKg')).toBe(true);
  });
  it('treats the install percentage entered in the UI as a percent, not thousand toman', () => {
    const at18 = calculateQuote(p, only('structure', 'installation'), defaultClimate, {}, 0, 'factory');
    const at10 = calculateQuote(p, only('structure', 'installation'), defaultClimate, { __v38_installPct: 10 }, 0, 'factory');
    expect(at18.v38?.installAmount).toBeGreaterThan(0);
    // مبنای نصب = اقلام انتخابی منهای مبلغ ساختِ داخل اسکلت
    expect(at10.v38?.installAmount).toBe(Math.round(((at10.v38?.subtotal ?? 0) - (at10.v38?.fabAmount ?? 0)) * 10 / 100));
    expect(at10.v38?.installAmount).toBeLessThan(at18.v38?.installAmount ?? 0);
  });
  it('does not deduct fabrication from the install base when the skeleton section is off', () => {
    // با اسکلت خاموش، ساخت داخل هیچ قلمی نیست؛ مبنای نصب باید عین مبلغ اقلام انتخابی باشد.
    const noSkeleton = calculateQuote(p, only('construction', 'installation'), defaultClimate, { fabM2: 50000 }, 0, 'factory');
    expect(noSkeleton.groups.some(g => g.id === 'structure')).toBe(false);
    expect(noSkeleton.v38?.installAmount).toBe(Math.round((noSkeleton.v38?.subtotal ?? 0) * 18 / 100));
    // با اسکلت روشن، ساخت فقط از مبنای نصب کنار می‌رود و در مبلغ اسکلت می‌نشیند.
    const withSkeleton = calculateQuote(p, only('structure', 'installation'), defaultClimate, { fabM2: 50000 }, 0, 'factory');
    const base = Math.max(0, (withSkeleton.v38?.subtotal ?? 0) - (withSkeleton.v38?.fabAmount ?? 0));
    expect(withSkeleton.v38?.installAmount).toBe(Math.round(base * 18 / 100));
    expect(withSkeleton.v38?.fabAmount).toBeGreaterThan(0);
  });
  it('keeps fabrication at zero unless the user enters a per-m2 rate (Excel B15 empty means zero)', () => {
    const q = calculateQuote(p, only('structure'), defaultClimate, {}, 0, 'factory');
    expect(q.v38?.fabAmount).toBe(0);
    const skeleton = q.groups[0]?.materials[0];
    expect(skeleton?.amount).toBe(Math.round((skeleton?.qty ?? 0) * (skeleton?.rate ?? 0)));
  });
});
