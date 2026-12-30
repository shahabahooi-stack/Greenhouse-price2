import { HyperFormula, CellError } from 'hyperformula';
import workbook from './workbook-data.json';
import { area, computeBOM, type Inputs, type Piece } from './metrage';
import { metalLabels, metalPriceKey, metalRateKey, metalQuantity, metalWeightKey, pipeWeightKgPerMetre, type MetalType } from './metal-material';
import { hasCorridor, corridorWidth } from './greenhouse-layout';
import { corridorInputs, corridorTitle } from './corridor-metrage';
import { connectorWeights, isPipeConnector, sheetRateKey, sheetDensityKey, defaultSheetDensity } from './sheet-connectors';
import { dimensionErrors } from './dimension-validation';
import { createFormulaSheet } from './formulas/formula-engine';
import { MILDEST_TEMPERATURE, COLDEST_TEMPERATURE } from './formulas/heating-model';
import { sizeExhaustFans, sizeHeatingEquipment } from './equipment-sizing';

export const quoteItems = [
  { id: 'structure', title: 'اسکلت و اتصالات' },
  { id: 'cover', title: 'پوشش' },
  { id: 'fan', title: 'تهویه و فن‌ها' },
  { id: 'cooling', title: 'سرمایش پد و تجهیزات' },
  { id: 'rollup', title: 'رول آپ' },
  { id: 'heating', title: 'گرمایش' },
  { id: 'mist', title: 'مه‌پاش' },
  { id: 'irrigation', title: 'سیستم آبیاری' },
  { id: 'construction', title: 'مصالح ساختمانی' },
  { id: 'installation', title: 'نصب' },
  { id: 'transport', title: 'ساخت و حمل' },
] as const;
export type QuoteId = typeof quoteItems[number]['id'];
export type Selection = Record<QuoteId, boolean>;
export const defaultSelection: Selection = { structure: true, cover: true, fan: false, cooling: false, rollup: false, heating: false, mist: false, irrigation: false, construction: false, installation: false, transport: false };
export const defaultClimate = { altitude: 550, light: 50, temperatureRise: 3.8, effectiveHeight: 3, outsideTemperature: -14, heatingMode: 'standard', heatingCover: 'plastic', burnerPower: 300000 };
export type Climate = typeof defaultClimate;
export interface SheetStock { thicknessMm: number; density: number }
export interface Material { id: string; title: string; unit: string; qty: number; priceKey: string; source: string; rate: number; amount: number; pieces?: Piece[]; sheet?: SheetStock; padRollHeight?: number }
export interface QuoteGroup { id: QuoteId | 'corridor'; title: string; materials: Material[]; base: number; amount: number; rate: number }
const PRICE = 'قیمت اجناس حتما بروز شود';
const STRUCTURE = 'سازه بدون پنجره ';
export const workbookPrices = [
  ...Array.from({ length: 42 }, (_, i) => ({ col: 'A', row: i + 3, titleCol: 2, unitCol: 1 })),
  ...Array.from({ length: 23 }, (_, i) => ({ col: 'E', row: i + 3, titleCol: 6, unitCol: 5 })),
  ...Array.from({ length: 10 }, (_, i) => ({ col: 'I', row: i + 3, titleCol: 10, unitCol: 9 })),
  ...Array.from({ length: 6 }, (_, i) => ({ col: 'E', row: i + 39, titleCol: 6, unitCol: 5 })),
  { col: 'I', row: 17, titleCol: 10, unitCol: 9 }, { col: 'I', row: 18, titleCol: 10, unitCol: 9 },
].map(p => {
  const row = workbook[PRICE][p.row - 1];
  const rawTitle = row?.[p.titleCol];
  const overrides: Record<string, string> = {
    A13: 'ناودانی ۹ خم سطح صاف (۵۰ سانتی‌متر) ضخامت ۲ میل',
    A11: 'پروفیل ۶۰×۶۰ ضخامت ۲ میل بادبند K و V',
    E3: 'پد سلولزی', E7: 'منبع آب سرمایش', E20: 'لوله ۳۲ ضخامت ۲', E21: 'لوله ۳۲ ضخامت ۱٫۵', E22: 'پلاستیک رول آپ', E39: 'پلاستیک سقف',
  };
  const cell = `${p.col}${p.row}`;
  return { key: `__excel_${cell}`, title: overrides[cell] ?? (typeof rawTitle === 'string' && !rawTitle.startsWith('=') ? rawTitle.trim() : cell), unit: String(row?.[p.unitCol] ?? 'عدد').replace('کبلو', 'کیلو'), cell };
}).filter(p => p.title !== p.cell);
export const extraPrices = [
  { key: '__excel_burner', title: 'مشعل گازی (هر دستگاه)', unit: 'دستگاه' },
  { key: '__excel_furnace', title: 'کوره هوای گرم (هر دستگاه)', unit: 'دستگاه' },
  { key: '__excel_I14', title: 'نصب مه‌پاش (مبلغ ثابت)', unit: 'مجموع' },
  { key: '__excel_E19_cooling', title: 'زانو ۶۳ سرمایش', unit: 'عدد' },
  { key: '__fan_circulation_60', title: 'فن سیرکوله ۶۰', unit: 'عدد' },
];

const structureMaterialOrder = [
  /^پروفیل ۸۰×۸۰/,
  /^پروفیل ۷۰×۷۰/,
  /^لوله ۶۰ ضخامت ۱٫۵ میل کمان/,
  /^لوله ۶۰ ضخامت ۲ میل بادبند/,
  /^پروفیل ۶۰×۶۰ ضخامت ۲ میل بادبند/,
  /^لوله ۴۲ ضخامت ۲ میل ساپورت/,
  /^لوله ۴۲ ضخامت ۲ میل سرانداز/,
  /^لوله ۳۲ ضخامت ۱٫۵ میل سرانداز/,
  /^لوله ۳۲ ضخامت ۱٫۵ میل دست/,
  /^لوله ۳۲ ضخامت ۲ میل پلاستیک‌کش/,
  /^پروفیل ترکیبی/,
  /^قفل فنر/,
  /^تعداد بست سر ستون/,
  /^ناودانی ۹ خم/,
];
function sortStructureMaterials(materials: Material[]) {
  return materials.map((material, index) => ({ material, index })).sort((a, b) => {
    const title = (item: Material) => item.title.replace(/\s+—\s*(ورق فابریک|آبکاری‌شده).*$/, '');
    const rank = (item: Material) => {
      const currentTitle = title(item);
      const found = structureMaterialOrder.findIndex(pattern => pattern.test(currentTitle));
      if (currentTitle.startsWith('تعداد بست سر ستون یک طرفه') || currentTitle.startsWith('تعداد بست سر ستون دوطرفه')) return 11;
      return found < 0 ? structureMaterialOrder.length : found;
    };
    return rank(a.material) - rank(b.material) || a.index - b.index;
  }).map(({ material }) => material);
}

export function emptyQuote(issues: string[], metalType: MetalType): QuoteResult {
  return { groups: [], total: 0, squareMetres: 0, missing: [], issues, diagnostics: { padHeight: 0, padArea: 0, tankLitres: 0, heatingWatts: 0 }, metalFields: [], metalType };
}
export function calculateQuote(p: Inputs, selected: Selection, climate: Climate, prices: Record<string, number>, profit: number, metalType: MetalType = 'plated'): QuoteResult {
  const errors = Object.values(dimensionErrors(p));
  if (errors.length > 0) return emptyQuote(errors, metalType);
  if (!hasCorridor(p)) return calculateSingleQuote(p, selected, climate, prices, profit, metalType);
  const half = calculateSingleQuote({ ...p, length: p.length / 2, reverseCorridor: false }, selected, climate, prices, profit, metalType);
  const corridor = corridorWidth(p) > 0 ? calculateSingleQuote({ ...corridorInputs(p), structure: 'spanish' }, { ...defaultSelection, structure: selected.structure, cover: false }, climate, prices, profit, metalType, true) : undefined;
  const squareMetres = area(p);
  const groups: QuoteGroup[] = half.groups.map(group => {
    const materials = [
      ...group.materials.map(material => ({ ...material, qty: material.qty * 2, amount: material.amount * 2,
        ...(material.pieces ? { pieces: material.pieces.map(piece => ({ ...piece, count: piece.count * 2 })) } : {}),
        source: `${material.source} · ۲ × متره سازهٔ ${p.length / 2} متری، هرکدام ${p.spans} دهانه` })),
    ];
    const base = materials.reduce((sum, material) => sum + material.amount, 0);
    const amount = base * (1 + Math.max(0, profit) / 100);
    return { ...group, materials, base, amount, rate: squareMetres > 0 ? amount / squareMetres : 0 };
  });
  if (corridor && corridor.groups.length > 0) {
    const materials = corridor.groups.flatMap(group => group.materials.map(material => ({ ...material,
      id: `corridor-${material.id}`, title: `پنجره سقفی · ${material.title}`,
      source: `${material.source} · ${corridorTitle(p)} · طول ${p.spans * p.width} متر` })));
    const base = materials.reduce((sum, material) => sum + material.amount, 0);
    const amount = base * (1 + Math.max(0, profit) / 100);
    groups.push({ id: 'corridor', title: corridorTitle(p), materials, base, amount, rate: squareMetres > 0 ? amount / squareMetres : 0 });
  }
  const issues = [...half.issues, ...(corridor?.issues ?? []).map(issue => `کوریدور معکوس: ${issue}`)];
  if (selected.structure || selected.cover) issues.push('متره کوریدور معکوس فعلاً فقط شامل اقلام مشخص پنجره سقفی است؛ سایر مصالح و سهم پنجره از ردیف‌های مشترک، منتظر تعریف آیتم‌به‌آیتم هستند.');
  if (corridorWidth(p) <= 0) issues.push('عرض کوریدور معکوس را بیشتر از صفر وارد کنید.');
  return { ...half, groups, total: groups.reduce((sum, group) => sum + group.amount, 0), squareMetres,
    metalFields: [...half.metalFields, ...(corridor?.metalFields ?? [])].filter((field, index, fields) => fields.findIndex(item => item.key === field.key) === index),
    missing: groups.flatMap(group => group.materials).filter(material => prices[material.priceKey] === undefined || (prices[material.priceKey] ?? 0) < 0), issues,
    diagnostics: { ...half.diagnostics, padArea: half.diagnostics.padArea * 2, tankLitres: half.diagnostics.tankLitres * 2, heatingWatts: half.diagnostics.heatingWatts * 2 },
  };
}

function calculateSingleQuote(p: Inputs, selected: Selection, climate: Climate, prices: Record<string, number>, profit: number, metalType: MetalType, corridorWindowOnly = false) {
  // Workbook prices are deliberately cleared: only admin-entered toman prices are used.
  const data = structuredClone(workbook) as Record<string, (string | number | null)[][]>;
  const engine = HyperFormula.buildFromSheets(data, { licenseKey: 'gpl-v3' });
  const sid = (sheet: string) => { const id = engine.getSheetId(sheet); if (id === undefined) throw new Error('Missing workbook sheet'); return id; };
  const address = (sheet: string, cell: string) => { const a = engine.simpleCellAddressFromString(cell, sid(sheet)); if (!a) throw new Error('Invalid workbook address'); return a; };
  const put = (sheet: string, cell: string, value: string | number) => engine.setCellContents(address(sheet, cell), [[value]]);
  const issues = new Set<string>();
  if (selected.irrigation) issues.add('متره سیستم آبیاری منتظر فرمول‌ها و اقلام تأییدشده شهاب است؛ هنوز مقدار یا قیمت آبیاری محاسبه نشده است.');
  // محاسبهٔ کمیت‌ها با مدل‌های تمیز فرمول (src/lib/formulas)؛ HyperFormula فقط برای شیت‌هایی که هنوز منتقل نشده‌اند می‌ماند.
  const formulaSheetIds: Record<string, string> = { [STRUCTURE]: 'closed', 'سازه با پنجره یکطرفه': 'win1', 'سازه با پنجره دوطرفه': 'win2', 'پوشش ': 'cover', 'سرمایش': 'cooling', 'گرمایش': 'heating', 'مه پاش': 'mist' };
  const formulas = createFormulaSheet({
    columnHeight: p.columnHeight, totalWidth: p.spans * p.width, length: p.length, spanWidth: p.width,
    effectiveHeight: climate.effectiveHeight, altitude: climate.altitude, light: climate.light, temperatureRise: climate.temperatureRise,
    heatingCover: climate.heatingCover === 'plastic' ? 'پلاستیک' : climate.heatingCover === 'polycarbonate' ? 'پلی کربنات' : 'شیشه',
    outsideTemperature: climate.outsideTemperature, burnerPower: climate.burnerPower,
    coveringMaterial: p.coveringMaterial ?? 'plastic-roof-polycarbonate-walls',
  });
  const read = (sheet: string, cell: string) => { const formulaId = formulaSheetIds[sheet]; if (formulaId) return formulas.read(`${formulaId}!${cell}`); const v = engine.getCellValue(address(sheet, cell)); if (v instanceof CellError) { issues.add(`خطای رابطه در ${sheet}، ${cell}`); return 0; } return typeof v === 'number' ? v : 0; };
  engine.batch(() => {
    for (const row of workbookPrices) put(PRICE, row.cell, prices[row.key] ?? 0);
    put(PRICE, 'J21', p.columnHeight); put(PRICE, 'K21', p.spans * p.width); put(PRICE, 'L21', p.length); put(PRICE, 'M21', p.width);
    put('سرمایش', 'L6', climate.effectiveHeight); put('سرمایش', 'L7', climate.altitude); put('سرمایش', 'L8', climate.light); put('سرمایش', 'L9', climate.temperatureRise);
    put('گرمایش', 'N7', climate.outsideTemperature); put('گرمایش', 'M11', climate.burnerPower);
    put('گرمایش', 'N5', climate.heatingCover === 'plastic' ? 'پلاستیک' : climate.heatingCover === 'polycarbonate' ? 'پلی کربنات' : 'شیشه');
  });
  if (selected.heating && (climate.outsideTemperature > MILDEST_TEMPERATURE || climate.outsideTemperature < COLDEST_TEMPERATURE)) issues.add(`دمای بیرون گرمایش باید بین ${COLDEST_TEMPERATURE}- و ${-MILDEST_TEMPERATURE}- باشد؛ ضریب سرما برای مقدار خارج از این بازه به نزدیک‌ترین حد محدود شد.`);
  const groups: QuoteGroup[] = [];
  const metalFields: { key: string; title: string; unit: string }[] = [];
  const pipeWeight = (diameterMm: number, thicknessMm: number) => {
    const density = prices[sheetDensityKey] ?? defaultSheetDensity;
    if (!Number.isFinite(density) || density <= 0) {
      issues.add('چگالی محاسباتی فولاد باید بیشتر از صفر باشد.');
      return undefined;
    }
    return pipeWeightKgPerMetre(diameterMm, thicknessMm, density);
  };
  const pushMetal = (push: (title: string, qty: number, unit: string, key: string, source: string, pieces?: Piece[], sheet?: SheetStock, padRollHeight?: number) => void, title: string, metres: number, key: string, source: string, knownWeight?: number, pieces?: Piece[]) => {
    const weight = prices[metalWeightKey(key)] ?? knownWeight;
    for (const type of ['factory', 'plated'] as const) {
      const fieldKey = metalPriceKey(key, type);
      if (!metalFields.some(f => f.key === fieldKey)) metalFields.push({ key: fieldKey, title: `${title} — ${metalLabels[type]}`, unit: type === 'factory' ? 'متر' : 'کیلو' });
    }
    if (knownWeight === undefined && !metalFields.some(f => f.key === metalWeightKey(key))) metalFields.push({ key: metalWeightKey(key), title: `وزن هر متر ${title}`, unit: 'کیلو / متر' });
    const converted = metalQuantity(metres, weight, metalType);
    if (!converted.valid && metres > 0) issues.add(`وزن هر متر ${title} برای محاسبه آبکاری‌شده ثبت نشده است.`);
    push(`${title} — ${metalLabels[metalType]}`, converted.qty, converted.unit, metalRateKey(key, title, metalType), `${source} · طول ${metres} متر${metalType === 'plated' ? ` × ${weight ?? '—'} کیلو/متر` : ''}`, pieces);
  };
  const add = (id: QuoteId, build: (push: (title: string, qty: number, unit: string, key: string, source: string, pieces?: Piece[], sheet?: SheetStock, padRollHeight?: number) => void) => void) => {
    if (!selected[id]) return;
    const materials: Material[] = [];
    const push = (title: string, qty: number, unit: string, key: string, source: string, pieces?: Piece[], sheet?: SheetStock, padRollHeight?: number) => {
      if (!Number.isFinite(qty) || qty < 0) { issues.add(`مقدار نامعتبر ${title} (${source})؛ این رابطه نیازمند تأیید است.`); return; }
      if (qty === 0) return;
      const density = prices[sheetDensityKey] ?? defaultSheetDensity;
      const sheets = connectorWeights(title, qty, density);
      if (sheets.length) {
        if (!Number.isFinite(density) || density <= 0) { issues.add('چگالی محاسباتی فولاد باید بیشتر از صفر باشد.'); return; }
        for (const sheet of sheets) {
          const priceKey = sheetRateKey(sheet.thickness);
          const rate = prices[priceKey] ?? 0;
          materials.push({ id: `${id}-${materials.length}`, title: `${title} · ورق ${sheet.thickness} میل`, qty: sheet.qty, unit: 'کیلو', priceKey, rate, amount: sheet.qty * rate,
            sheet: { thicknessMm: sheet.thickness, density },
            source: `${source} · ${qty} قطعه × [${sheet.source}] × ضخامت ${sheet.thickness} میلی‌متر × چگالی ${density} کیلو/مترمکعب · ابعاد_اتصالات.xlsx · با حدود ۱۰٪ پرت تولید` });
        }
        return;
      }
      if (isPipeConnector(title)) {
        pushMetal(push, 'لوله ۴۲ ضخامت ۲ بست پلاستیک‌کش', qty * 0.07, '__connector_pipe42', `${source} · ${qty} قطعه × ۷ سانتی‌متر؛ ابعاد_اتصالات.xlsx!H5`, Math.PI * (0.042 ** 2 - 0.038 ** 2) / 4 * density);
        push('پیچ ۱۰ طول ۵ سانتی‌متر بست پلاستیک‌کش', qty, 'عدد', '__connector_bolt10_5', `${source} · یک پیچ برای هر بست؛ ابعاد_اتصالات.xlsx!J6`);
        return;
      }
      const rate = prices[key] ?? 0;
      materials.push({ id: `${id}-${materials.length}`, title, qty, unit, priceKey: key, source, rate, amount: qty * rate, ...(pieces?.length ? { pieces } : {}), ...(sheet ? { sheet } : {}), ...(padRollHeight ? { padRollHeight } : {}) });
    };
    build(push);
    const orderedMaterials = id === 'structure' ? sortStructureMaterials(materials) : materials;
    const base = orderedMaterials.reduce((sum, m) => sum + m.amount, 0);
    const amount = base * (1 + Math.max(0, profit) / 100);
    groups.push({ id, title: quoteItems.find(i => i.id === id)?.title ?? id, materials: orderedMaterials, base, amount, rate: area(p) > 0 ? amount / area(p) : 0 });
  };
  add('structure', push => {
    const allPlasticCover = p.coveringMaterial === 'plastic-roof-and-walls';
    if (allPlasticCover && p.covering && p.structure !== 'spanish') issues.add('متره پروفیل ترکیبیِ تمام‌پلاستیک برای سازه ایرانی هنوز تعریف نشده است.');
    if (p.structure !== 'spanish') {
      computeBOM({ ...p, covering: false }).filter(i => i.id !== 'concrete').forEach(i => {
        if (i.unit === 'متر') pushMetal(push, i.title, i.qty, i.id, 'متره اولیه سازه ایرانی', undefined, i.pieces);
        else push(i.title, i.qty, i.unit, i.id, 'متره اولیه سازه ایرانی');
      });
      issues.add('اکسل فقط سازه اسپانیایی دارد؛ متره ایرانی هنوز از فرمول اولیه استفاده می‌کند.');
      return;
    }
    const sheet = p.skylight ? p.skylightButterfly ? 'سازه با پنجره دوطرفه' : 'سازه با پنجره یکطرفه' : STRUCTURE;
    // The window sheets link many prices to differently named goods. Never price those mismatched links silently.
    if (p.skylight) issues.add('ارجاع قیمت‌های سازه پنجره‌دار با نام اجناس همخوان نیست؛ قیمت این اقلام باید جداگانه تأیید و ثبت شود.');
    const end = p.skylight ? 46 : 43;
    for (let r = 3; r <= end; r++) {
      // Only explicitly window-specific rows survive the owner's corridor reset.
      // Mixed pipe/hardware rows need owner-approved window quantities before inclusion.
      if (corridorWindowOnly && r < 40) continue;
      const sourceTitle = String(data[sheet]?.[r - 1]?.[0] ?? '');
      const title = !p.skylight && r === 9 ? 'پروفیل ۸۰×۸۰ ضخامت ۲ میل پایه‌های گلخانه'
        : !p.skylight && r === 10 ? 'پروفیل ۷۰×۷۰ ضخامت ۲ میل پروفیل‌های نما'
          : !p.skylight && r === 13 ? 'ناودانی ۹ خم سطح صاف (۵۰ سانتی‌متر) ضخامت ۲ میل'
            : sourceTitle;
      if (!title) continue;
      let qty = read(sheet, `B${r}`);
      const priceCell = !p.skylight && r === 3 ? 'A4' : !p.skylight && r === 4 ? 'A3' : `A${r}`;
      const priceDef = p.skylight ? undefined : workbookPrices.find(i => i.cell === priceCell);
      const key = priceDef?.key ?? `__excel_structure_${p.skylight ? 'window' : 'closed'}_${r}`;
      let unit = priceDef?.unit ?? 'عدد';
      if (!p.skylight) {
        if (r === 11) {
          const brace = computeBOM({ ...p, covering: false }).find(item => item.id === 'k-brace');
          if (brace && brace.qty > 0) {
            const density = prices[sheetDensityKey] ?? defaultSheetDensity;
            const profile60Weight = Number.isFinite(density) && density > 0 ? 4 * 0.06 * 0.002 * density : undefined;
            pushMetal(push, 'پروفیل ۶۰×۶۰ ضخامت ۲ میل بادبند K و V', brace.qty, key,
              `متره بادبند K و V · ${brace.detail}`, profile60Weight, brace.pieces);
          }
          continue;
        }
        if (r === 3) {
          pushMetal(push, 'لوله ۶۰ ضخامت ۱٫۵ میل کمان گلخانه', qty * 6, key, `${sheet}!B3 × ۶ متر`, pipeWeight(60, 1.5), [{ length: 6, count: qty }]);
          continue;
        }
        if (r === 4) {
          pushMetal(push, 'لوله ۶۰ ضخامت ۲ میل بادبند نما', qty * 6, key, `${sheet}!B4 × ۶ متر`, pipeWeight(60, 2), [{ length: 6, count: qty }]);
          continue;
        }
        if (r === 5 || r === 6) {
          const support = r === 5;
          const sticks = read(sheet, support ? 'B5' : 'B6');
          const metres = sticks * 6;
          pushMetal(push, support ? 'لوله ۴۲ ضخامت ۲ میل ساپورت' : 'لوله ۴۲ ضخامت ۲ میل سرانداز راس', metres,
            '__excel_structure_pipe42_2', `${sheet}!${support ? 'O23' : 'I22'} × ۶ متر`, pipeWeight(42, 2), [{ length: 6, count: sticks }]);
          continue;
        }
        if (r === 7) {
          const midSticks = read(sheet, 'I26');
          const braceSticks = read(sheet, 'B44');
          const pullerSticks = read(sheet, 'O27');
          pushMetal(push, 'لوله ۳۲ ضخامت ۱٫۵ میل سرانداز میانی (دو خط)', midSticks * 6,
            '__excel_structure_pipe32_15', `${sheet}!I26 × ۶ متر`, pipeWeight(32, 1.5), [{ length: 6, count: midSticks }]);
          pushMetal(push, 'لوله ۳۲ ضخامت ۱٫۵ میل دست‌های کمان', braceSticks * 6,
            '__excel_structure_pipe32_15', `${sheet}!B44 × ۶ متر`, pipeWeight(32, 1.5), [{ length: 6, count: braceSticks }]);
          pushMetal(push, 'لوله ۳۲ ضخامت ۲ میل پلاستیک‌کش‌های گلخانه', pullerSticks * 6,
            '__excel_structure_pipe32_2', `${sheet}!O27 × ۶ متر`, pipeWeight(32, 2), [{ length: 6, count: pullerSticks }]);
          continue;
        }
        if (r === 8) continue;
      }
      if (allPlasticCover && p.covering && r === (p.skylight ? 11 : 14)) {
        const metres = qty * 5;
        push('پروفیل ترکیبی ضخامت ۱٫۲۵ میل دیواره‌ها', metres, 'متر', '__excel_structure_composite_profile_125', `${sheet}!B${r} × ۵ متر؛ جایگزین پروفیل U در حالت تمام‌پلاستیک`, [{ length: 5, count: qty }]);
        push('قفل فنر زیر ناودان و نوک تاج', metres, 'عدد', '__excel_structure_composite_lock_spring', `یک قفل فنر به‌ازای هر متر پروفیل ترکیبی (${sheet}!B${r})`);
        continue;
      }
      const weightCell = p.skylight ? ({ 3: 'Q22', 5: 'Q20', 6: 'Q20', 7: 'Q19', 9: 'Q15' } as Record<number, string>)[r] : ({ 3: 'S22', 6: 'S20', 7: 'S19', 9: 'S16', 10: 'S15', 11: 'S16' } as Record<number, string>)[r];
      if (weightCell) {
        const isColumn = !p.skylight && r === 9;
        const pieceLength = isColumn ? p.columnHeight + 0.7 : 6;
        const metres = qty * pieceLength;
        pushMetal(push, title, metres, key, `${sheet}!B${r} × ${isColumn ? 'طول پایه (ارتفاع + ۰٫۷)' : '۶ متر'}`, read(sheet, weightCell) / 6, [{ length: pieceLength, count: qty }]);
        continue;
      }
      if ((p.skylight && (r === 11 || r === 12)) || (!p.skylight && r === 14)) {
        const pieceLength = r === 12 && p.skylight ? 1 : 5;
        const metres = qty * pieceLength;
        pushMetal(push, title, metres, key, `${sheet}!B${r} × طول شاخه`, undefined, [{ length: pieceLength, count: qty }]);
        continue;
      }
      if (p.skylight && (r === 10 || r === 12 || r === 13)) unit = r === 10 ? 'کیلو' : 'متر';
      if (!p.skylight && r === 13) unit = 'کیلو';
      const gutterRollPieces = !p.skylight && r === 13 && qty > 0 ? [{ length: read(sheet, 'L11'), count: 2 }] : undefined;
      push(title, qty, unit, key, `${sheet}!B${r}${weightCell ? ` × ${weightCell}` : ''}${!p.skylight && r === 13 ? ' · دو رول عرض ۵۰ سانت در طول کل ناودانی‌ها' : ''}`, gutterRollPieces);
    }
    if (p.skylight && p.skylightSpans !== p.spans) issues.add('فرمول پنجره‌دار اکسل برای تمام دهانه‌هاست؛ پنجره بخشی از دهانه‌ها هنوز رابطه تأییدشده ندارد.');
  });
  add('cover', push => {
    for (let r = 3; r <= 8; r++) {
      if (p.coveringMaterial === 'plastic-roof-and-walls' && p.covering && r > 3) continue;
      const title = String(data['پوشش ']?.[r - 1]?.[8] ?? '');
      const def = workbookPrices.find(i => i.cell === `E${r + 36}`);
      push(title, read('پوشش ', `H${r}`), def?.unit ?? 'عدد', `__excel_E${r + 36}`, `پوشش!H${r}`);
    }
  });
  const coolingRows = [2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 16, 21, 22, 23, 24];
  add('cooling', push => {
    for (const r of coolingRows) {
      const title = r === 2 ? 'پد سلولزی' : r === 6 ? 'منبع آب سرمایش' : String(data['سرمایش']?.[r - 1]?.[9] ?? '');
      const col = r === 21 ? 'E19_cooling' : `E${r === 22 ? 23 : r === 23 ? 24 : r === 24 ? 25 : r + 1}`;
      const def = workbookPrices.find(i => i.cell === col);
      push(title, read('سرمایش', `I${r}`), def?.unit ?? 'عدد', `__excel_${col}`, `سرمایش!I${r}`, undefined, undefined, r === 2 ? read('سرمایش', 'K20') : undefined);
    }
    const rawFans = read('سرمایش', 'I8');
    const fanCount = sizeExhaustFans(rawFans);
    push('فن اگزاست ۱۴۰×۱۴۰', fanCount, 'عدد', '__excel_E9', `سرمایش!I8 · مقدار محاسبه‌شده ${rawFans.toFixed(2)} فن، گردشده به ${fanCount} دستگاه کامل`);
  });
  add('fan', push => {
    push('فن اگزاست ۱×۱ بالای قوس', read('سرمایش', 'I9'), 'عدد', '__excel_E10', 'سرمایش!I9 · یکی برای هر دهانه');
    push('فن سیرکوله ۶۰', read('سرمایش', 'I25'), 'عدد', '__fan_circulation_60', 'سرمایش!I25 · یکی برای هر دهانه');
  });
  add('rollup', push => {
    push('موتور رول آپ', read('سرمایش', 'I15'), 'عدد', '__excel_E16', 'سرمایش!I15');
    const rollupSticks2 = read('سرمایش', 'I17');
    const rollupSticks15 = read('سرمایش', 'I18');
    pushMetal(push, 'لوله ۳۲ ضخامت ۲ رول آپ', rollupSticks2 * 6, '__rollup_pipe_2', 'سرمایش!I17 × ۶', read(STRUCTURE, 'S19') / 6, [{ length: 6, count: rollupSticks2 }]);
    pushMetal(push, 'لوله ۳۲ ضخامت ۱٫۵ رول آپ', rollupSticks15 * 6, '__rollup_pipe_15', 'سرمایش!I18 × ۶', read(STRUCTURE, 'S24') / 6, [{ length: 6, count: rollupSticks15 }]);
    push('بست پلاستیک کش', read('سرمایش', 'I19'), 'عدد', '__excel_E18', 'سرمایش!I19');
    push('پلاستیک رول آپ', read('سرمایش', 'I20'), 'کیلو', '__excel_E22', 'سرمایش!I20');
  });
  add('heating', push => {
    if (climate.heatingMode === 'ordinary') {
      // حالت معمولی: هر ۸۰۰ متر مربع یک دستگاه با توان انتخابی کاربر.
      const rawCount = read('گرمایش', 'H11');
      const count = Math.max(1, Math.ceil(rawCount - 1e-9));
      const powerLabel = new Intl.NumberFormat('fa-IR').format(climate.burnerPower);
      const source = `گرمایش!H11 (متراژ ÷ ۸۰۰) · مقدار محاسبه‌شده ${rawCount.toFixed(2)}، گردشده به ${count} دستگاه کامل`;
      push(`مشعل گازی ${powerLabel} کیلوکالری`, count, 'دستگاه', '__excel_burner', source);
      push(`کوره هوای گرم ${powerLabel} کیلوکالری`, count, 'دستگاه', '__excel_furnace', source);
      return;
    }
    // حالت استاندارد: انرژی لازم از فرمول گرمایش و اندازه استاندارد بازار تعیین می‌شود.
    const requiredEnergy = read('گرمایش', 'M16');
    const sized = sizeHeatingEquipment(requiredEnergy);
    if (!sized) return;
    const powerLabel = new Intl.NumberFormat('fa-IR').format(sized.capacityKcal);
    const source = `گرمایش!M16 · انرژی لازم ${requiredEnergy.toFixed(0)} کیلوکالری · ظرفیت استاندارد ${powerLabel} کیلوکالری × ${sized.count} دستگاه کامل`;
    push(`مشعل گازی ${powerLabel} کیلوکالری`, sized.count, 'دستگاه', '__excel_burner', source);
    push(`کوره هوای گرم ${powerLabel} کیلوکالری`, sized.count, 'دستگاه', '__excel_furnace', source);
  });
  add('mist', push => {
    for (let r = 4; r <= 14; r++) {
      const def = workbookPrices.find(i => i.cell === `I${r - 1}`);
      push(String(data['مه پاش']?.[r - 1]?.[13] ?? ''), read('مه پاش', `M${r}`), def?.unit ?? 'عدد', `__excel_I${r - 1}`, `مه پاش!M${r}`);
    }
    push('نصب مه‌پاش (مبلغ ثابت)', 1, 'مجموع', '__excel_I14', 'مه پاش!K15');
  });
  add('construction', push => {
    computeBOM({ ...p, covering: true }).filter(i => i.id === 'blocks' || i.id === 'concrete').forEach(i => {
      push(i.title, i.qty, i.unit, i.id, `متره نسخه قبلی · ${i.detail}`);
    });
  });
  add('installation', push => push('نصب اسکلت، پوشش و سرمایش', area(p), 'متر مربع', '__excel_I17', 'قیمت اجناس!I29'));
  add('transport', push => push('ساخت و حمل و نقل', area(p), 'متر مربع', '__excel_I18', 'قیمت اجناس!I30'));
  const diagnostics = { padHeight: 0, padArea: 0, tankLitres: 0, heatingWatts: 0 };
  if (selected.cooling) { diagnostics.padHeight = read('سرمایش', 'K20'); diagnostics.padArea = read('سرمایش', 'L22'); diagnostics.tankLitres = read('سرمایش', 'L24'); }
  if (selected.heating) diagnostics.heatingWatts = read('گرمایش', 'M15');
  engine.destroy();
  const missing = groups.flatMap(g => g.materials).filter(m => prices[m.priceKey] === undefined || (prices[m.priceKey] ?? 0) < 0);
  return { groups, total: groups.reduce((sum, g) => sum + g.amount, 0), squareMetres: area(p), missing, issues: [...issues], diagnostics, metalFields, metalType };
}
export interface QuoteResult { groups: QuoteGroup[]; total: number; squareMetres: number; missing: Material[]; issues: string[]; diagnostics: { padHeight: number; padArea: number; tankLitres: number; heatingWatts: number }; metalFields: { key: string; title: string; unit: string }[]; metalType: MetalType }