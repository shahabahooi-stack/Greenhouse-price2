import { HyperFormula, CellError } from 'hyperformula';
import workbook from './workbook-data.json';
import { area, computeBOM, type Inputs } from './metrage';

export const quoteItems = [
  { id: 'structure', title: 'اسکلت و اتصالات' },
  { id: 'cover', title: 'پوشش' },
  { id: 'fan', title: 'تهویه و فن‌ها' },
  { id: 'cooling', title: 'سرمایش پد و تجهیزات' },
  { id: 'rollup', title: 'رول آپ' },
  { id: 'heating', title: 'گرمایش' },
  { id: 'mist', title: 'مه‌پاش' },
  { id: 'construction', title: 'مصالح ساختمانی' },
  { id: 'installation', title: 'نصب' },
  { id: 'transport', title: 'ساخت و حمل' },
] as const;
export type QuoteId = typeof quoteItems[number]['id'];
export type Selection = Record<QuoteId, boolean>;
export const defaultSelection: Selection = { structure: true, cover: true, fan: false, cooling: false, rollup: false, heating: false, mist: false, construction: false, installation: false, transport: false };
export const defaultClimate = { altitude: 550, light: 50, temperatureRise: 3.8, effectiveHeight: 3, outsideTemperature: -14, heatingMode: 'standard', heatingCover: 'plastic', burnerPower: 300000 };
export type Climate = typeof defaultClimate;
export interface Material { id: string; title: string; unit: string; qty: number; priceKey: string; source: string; rate: number; amount: number }
export interface QuoteGroup { id: QuoteId; title: string; materials: Material[]; base: number; amount: number; rate: number }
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
  const overrides: Record<string, string> = { E3: 'پد سلولزی', E7: 'منبع آب سرمایش', E20: 'لوله ۳۲ ضخامت ۲', E21: 'لوله ۳۲ ضخامت ۱٫۵', E22: 'پلاستیک رول آپ', E39: 'پلاستیک سقف' };
  const cell = `${p.col}${p.row}`;
  return { key: `__excel_${cell}`, title: overrides[cell] ?? (typeof rawTitle === 'string' && !rawTitle.startsWith('=') ? rawTitle.trim() : cell), unit: String(row?.[p.unitCol] ?? 'عدد'), cell };
}).filter(p => p.title !== p.cell);
export const extraPrices = [
  { key: '__excel_burner', title: 'مشعل گرمایش', unit: 'دستگاه' },
  { key: '__excel_furnace', title: 'کوره گرمایش', unit: 'دستگاه' },
  { key: '__excel_I14', title: 'نصب مه‌پاش (مبلغ ثابت اکسل)', unit: 'مجموع' },
  { key: '__excel_E19_cooling', title: 'زانو ۶۳ سرمایش', unit: 'عدد' },
];

export function calculateQuote(p: Inputs, selected: Selection, climate: Climate, prices: Record<string, number>, profit: number) {
  // Workbook prices are deliberately cleared: only admin-entered toman prices are used.
  const data = structuredClone(workbook) as Record<string, (string | number | null)[][]>;
  const engine = HyperFormula.buildFromSheets(data, { licenseKey: 'gpl-v3' });
  const sid = (sheet: string) => { const id = engine.getSheetId(sheet); if (id === undefined) throw new Error('Missing workbook sheet'); return id; };
  const address = (sheet: string, cell: string) => { const a = engine.simpleCellAddressFromString(cell, sid(sheet)); if (!a) throw new Error('Invalid workbook address'); return a; };
  const put = (sheet: string, cell: string, value: string | number) => engine.setCellContents(address(sheet, cell), [[value]]);
  const issues = new Set<string>();
  const read = (sheet: string, cell: string) => { const v = engine.getCellValue(address(sheet, cell)); if (v instanceof CellError) { issues.add(`خطای رابطه در ${sheet}، ${cell}`); return 0; } return typeof v === 'number' ? v : 0; };
  engine.batch(() => {
    for (const row of workbookPrices) put(PRICE, row.cell, prices[row.key] ?? 0);
    put(PRICE, 'J21', p.columnHeight); put(PRICE, 'K21', p.spans * p.width); put(PRICE, 'L21', p.length); put(PRICE, 'M21', p.width);
    put('سرمایش', 'L6', climate.effectiveHeight); put('سرمایش', 'L7', climate.altitude); put('سرمایش', 'L8', climate.light); put('سرمایش', 'L9', climate.temperatureRise);
    put('گرمایش', 'N7', climate.outsideTemperature); put('گرمایش', 'M11', climate.burnerPower);
    put('گرمایش', 'N5', climate.heatingCover === 'plastic' ? 'پلاستیک' : climate.heatingCover === 'polycarbonate' ? 'پلی کربنات' : 'شیشه');
  });
  if (selected.cooling || selected.fan || selected.rollup || selected.cover) {
    if (p.length > 28 && p.length <= 30) issues.add('اکسل برای طول بیشتر از ۲۸ تا ۳۰ متر شاخه معتبر محاسبه فن ندارد؛ رابطه باید تأیید شود.');
    if (climate.light > 45 && climate.light < 50) issues.add('ضریب نور بین ۴۵ و ۵۰ در اکسل تعریف نشده است.');
    if (climate.temperatureRise > 5.5) issues.add('ضریب اختلاف دمای بیشتر از ۵٫۵ در اکسل تعریف نشده است.');
    if (selected.cover && (!selected.cooling || !selected.fan)) issues.add('فرمول پوشش اکسل حتی بدون انتخاب سرمایش و تهویه، محل پد و فن را لحاظ می‌کند؛ این وابستگی نیازمند تأیید است.');
  }
  const groups: QuoteGroup[] = [];
  const add = (id: QuoteId, build: (push: (title: string, qty: number, unit: string, key: string, source: string) => void) => void) => {
    if (!selected[id]) return;
    const materials: Material[] = [];
    const push = (title: string, qty: number, unit: string, key: string, source: string) => {
      if (!Number.isFinite(qty) || qty < 0) { issues.add(`مقدار نامعتبر ${title} (${source})؛ این رابطه نیازمند تأیید است.`); return; }
      if (qty === 0) return;
      const rate = prices[key] ?? 0;
      materials.push({ id: `${id}-${materials.length}`, title, qty, unit, priceKey: key, source, rate, amount: qty * rate });
    };
    build(push);
    const base = materials.reduce((sum, m) => sum + m.amount, 0);
    const amount = base * (1 + Math.max(0, profit) / 100);
    groups.push({ id, title: quoteItems.find(i => i.id === id)?.title ?? id, materials, base, amount, rate: area(p) > 0 ? amount / area(p) : 0 });
  };
  add('structure', push => {
    if (p.structure !== 'spanish') {
      computeBOM({ ...p, covering: false }).filter(i => i.id !== 'concrete').forEach(i => push(i.title, i.qty, i.unit, i.id, 'متره اولیه سازه ایرانی'));
      issues.add('اکسل فقط سازه اسپانیایی دارد؛ متره ایرانی هنوز از فرمول اولیه استفاده می‌کند.');
      return;
    }
    const sheet = p.skylight ? p.skylightButterfly ? 'سازه با پنجره دوطرفه' : 'سازه با پنجره یکطرفه' : STRUCTURE;
    // The window sheets link many prices to differently named goods. Never price those mismatched links silently.
    if (p.skylight) issues.add('ارجاع قیمت‌های سازه پنجره‌دار با نام اجناس همخوان نیست؛ قیمت این اقلام باید جداگانه تأیید و ثبت شود.');
    const end = p.skylight ? 46 : 43;
    for (let r = 3; r <= end; r++) {
      const title = String(data[sheet]?.[r - 1]?.[0] ?? '');
      if (!title) continue;
      let qty = read(sheet, `B${r}`);
      const priceDef = p.skylight ? undefined : workbookPrices.find(i => i.cell === `A${r}`);
      const key = priceDef?.key ?? `__excel_structure_${p.skylight ? 'window' : 'closed'}_${r}`;
      let unit = priceDef?.unit ?? 'عدد';
      const weightCell = p.skylight ? ({ 3: 'Q22', 5: 'Q20', 6: 'Q20', 7: 'Q19', 9: 'Q15' } as Record<number, string>)[r] : ({ 3: 'S22', 6: 'S20', 7: 'S19', 9: 'S16', 10: 'S15', 11: 'S16' } as Record<number, string>)[r];
      if (weightCell) { qty *= read(sheet, weightCell); unit = 'کیلو'; }
      if (p.skylight && (r === 10 || r === 12 || r === 13)) unit = r === 10 ? 'کیلو' : 'متر';
      if (!p.skylight && r === 13) unit = 'کیلو';
      push(title, qty, unit, key, `${sheet}!B${r}${weightCell ? ` × ${weightCell}` : ''}`);
    }
    if (!p.skylight) issues.add('در اکسل، پایه ۸۰×۸۰ با تعداد پایه قیمت‌گذاری شده و طول پایه در مبلغ نیست؛ تأیید این رابطه لازم است.');
    if (p.skylight && p.skylightSpans !== p.spans) issues.add('فرمول پنجره‌دار اکسل برای تمام دهانه‌هاست؛ پنجره بخشی از دهانه‌ها هنوز رابطه تأییدشده ندارد.');
  });
  add('cover', push => {
    for (let r = 3; r <= 8; r++) {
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
      push(title, read('سرمایش', `I${r}`), def?.unit ?? 'عدد', `__excel_${col}`, `سرمایش!I${r}`);
    }
  });
  add('fan', push => {
    push('فن اگزاست ۱۴۰×۱۴۰', read('سرمایش', 'I8'), 'عدد', '__excel_E9', 'تهویه!I8');
    push('فن تخلیه ۱×۱', read('سرمایش', 'I9'), 'عدد', '__excel_E10', 'تهویه!I9');
  });
  add('rollup', push => {
    for (const [r, cell, title, unit] of [[15, 'E16', 'موتور رول آپ', 'عدد'], [17, 'E18', 'شاخه لوله ۳۲ ضخامت ۲', 'شاخه'], [18, 'E20', 'شاخه لوله ۳۲ ضخامت ۱٫۵', 'شاخه'], [19, 'E21', 'بست پلاستیک کش', 'عدد'], [20, 'E22', 'پلاستیک رول آپ', 'کیلو']] as const) push(title, read('سرمایش', `I${r}`), unit, `__excel_${cell}`, `سرمایش!I${r}`);
    issues.add('ارجاع نرخ لوله‌ها و بست رول آپ در اکسل با واحد و نام اجناس همخوان نیست؛ تأیید لازم است.');
  });
  add('heating', push => {
    const qty = read('گرمایش', climate.heatingMode === 'standard' ? 'J3' : 'H11');
    push(`مشعل ${climate.burnerPower}`, qty, 'دستگاه', '__excel_burner', 'گرمایش!J3 / H11');
    push('کوره هوای گرم', qty, 'دستگاه', '__excel_furnace', 'گرمایش!J3 / H11');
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
  return { groups, total: groups.reduce((sum, g) => sum + g.amount, 0), squareMetres: area(p), missing, issues: [...issues], diagnostics };
}
export type QuoteResult = ReturnType<typeof calculateQuote>;