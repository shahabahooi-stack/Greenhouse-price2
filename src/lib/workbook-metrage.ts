// Adapter مترهٔ سایت قبلی روی موتور v38 (اکسل metreh_golkhaneh_v38).
// امضای calculateQuote و قرارداد QuoteResult حفظ شده‌اند تا رابط، پیش‌فاکتور، لیست خرید و لجستیک قبلی بدون تغییر کار کنند؛
// محاسبات از ماژول بومی metrage-v38.ts (پورت computeMetre) می‌آیند. نصب ۱۸٪ فقط روی اقلام انتخابی، ساخت فقط داخل اسکلت، حمل بدون ردیف جدا.
import workbook from './workbook-data.json';
import { area, type Inputs, type Piece } from './metrage';
import type { MetalType } from './metal-material';
import { hasCorridor, corridorWidth as layoutCorridorWidth } from './greenhouse-layout';
import { dimensionErrors } from './dimension-validation';
import { computeMetre38, defaultPrices, proformaDescriptions38, type V38Result } from './metrage-v38';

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
export const defaultClimate = { altitude: 550, light: 50, temperatureRise: 3.8, effectiveHeight: 3, outsideTemperature: -15, heatingMode: 'standard', heatingCover: 'plastic', burnerPower: 300000, region: 'hot-dry', uv: '10%' };
export type Climate = typeof defaultClimate;
export interface SheetStock { thicknessMm: number; density: number }
export interface Material { id: string; title: string; unit: string; qty: number; priceKey: string; source: string; rate: number; amount: number; pieces?: Piece[]; sheet?: SheetStock; padRollHeight?: number; desc?: string }
export interface QuoteGroup { id: QuoteId | 'corridor'; title: string; materials: Material[]; base: number; amount: number; rate: number }
export interface QuoteDiagnostics {
  padHeight: number; padArea: number; tankLitres: number; heatingWatts: number;
  padProposals?: { height: number; length: number; area: number; devPct: number; applied: boolean }[] | undefined;
  sciArea?: number | undefined; devPct?: number | undefined; warn?: boolean | undefined; tankSize?: number | undefined;
  heatingKcal?: number | undefined; furnaceCount?: number | undefined; plasticBuyArea?: number | undefined; corridorRealLength?: number | undefined;
}
export interface QuoteResult {
  groups: QuoteGroup[]; total: number; squareMetres: number; missing: Material[]; issues: string[];
  diagnostics: QuoteDiagnostics; metalFields: { key: string; title: string; unit: string }[]; metalType: MetalType;
  v38?: { inputs: Record<string, unknown>; items: V38Result['items']; buy: V38Result['buy']; meta: Record<string, unknown>; subtotal: number; installAmount: number; installPerM2: number; fabAmount: number; buyTotal: number; descriptions: Record<string, string> };
}
const PRICE = 'قیمت اجناس حتما بروز شود';
export const workbookPrices = [
  ...Array.from({ length: 42 }, (_, i) => ({ col: 'A', row: i + 3, titleCol: 2, unitCol: 1 })),
  ...Array.from({ length: 23 }, (_, i) => ({ col: 'E', row: i + 3, titleCol: 6, unitCol: 5 })),
  ...Array.from({ length: 10 }, (_, i) => ({ col: 'I', row: i + 3, titleCol: 10, unitCol: 9 })),
  ...Array.from({ length: 6 }, (_, i) => ({ col: 'E', row: i + 39, titleCol: 6, unitCol: 5 })),
  { col: 'I', row: 17, titleCol: 10, unitCol: 9 }, { col: 'I', row: 18, titleCol: 10, unitCol: 9 },
].map(p => {
  const row = (workbook as Record<string, (string | number | null)[][]>)[PRICE]?.[p.row - 1];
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

// ترجمهٔ کلیدهای قیمت ذخیره‌شدهٔ قدیمی به کلیدهای معنایی v38 (کلید معنایی مستقیم همیشه اولویت دارد).
// فقط نگاشت‌هایی مانده‌اند که کالا و واحدشان با کلید معنایی یکی است (تومان/عدد، تومان/مترمربع، تومان/دستگاه).
// نگاشت‌های ناهم‌واحدِ حذف‌شده: اسکلت←لوله ۶۰×۲ کیلویی (نرخ یک لوله، نرخ کل اسکلت نیست)،
// پمپ پد←لوله ۳۲ متری، قاب پد←قاب سه‌تکهٔ قدیمی، لوله‌کشی پد←لوله ۱۱۰ متری،
// نازل فوگر←پایه نازل قدیمی، پلاستیک←E39 کیلویی (موتور تومان/مترمربع می‌خواهد).
// قیمت ذخیره‌شده با این کلیدهای قدیمی عمداً به موتور نمی‌رسد تا مبلغی با واحد اشتباه ساخته نشود.
const LEGACY_PRICE_MAP: Record<string, string[]> = {
  burner: ['__excel_burner'],
  furnace300: ['__excel_furnace'],
  furnace250: ['__excel_furnace'],
  padM2: ['__excel_E3'],
  fan14: ['__excel_E9'],
  fan10: ['__excel_E10'],
  block: ['blocks'],
  concreteM3: ['concrete'],
};
function userPrice(prices: Record<string, number>, semanticKey: string): number | undefined {
  if (prices[semanticKey] !== undefined) return prices[semanticKey];
  // کلید نمایشی که رابط با آن نرخ را ذخیره می‌کند (__v38_* یا کلید قدیمی معادل در DISPLAY_KEY).
  const displayKey = displayKeyFor(semanticKey);
  if (displayKey !== semanticKey && prices[displayKey] !== undefined) return prices[displayKey];
  for (const legacy of LEGACY_PRICE_MAP[semanticKey] ?? []) if (prices[legacy] !== undefined) return prices[legacy];
  return undefined;
}
function hasUserPrice(prices: Record<string, number>, priceKey: string, semanticKey?: string): boolean {
  // فقط نرخی که resolver واقعاً به موتور می‌رساند، «ثبت‌شده» شمرده می‌شود.
  if (semanticKey) {
    const v = userPrice(prices, semanticKey);
    return v !== undefined && v >= 0;
  }
  return prices[priceKey] !== undefined && (prices[priceKey] ?? 0) >= 0;
}

// کلید معنایی قطعی هر قلم پیش‌فاکتور v38 از روی بخش و عنوان (موتور کلید آخرین priceOf را برای اقلام مرکب همیشه درست نمی‌دهد).
function semanticKeyForItem(sec: string, title: string, fallback?: string, unit?: string): string {
  const has = (...parts: string[]) => parts.some(part => title.includes(part));
  if (sec === 'skeleton') return 'skeletonKg';
  if (sec === 'cover') {
    if (has('چسب')) return 'tapeRoll';
    if (has('پروفیل H گالوانیزه', 'پروفیل U گالوانیزه')) return title.includes('لاکینک') ? 'lockinkM' : 'profileM';
    if (has('پروفیل آلومینیوم', 'پروفیل F', 'پاسار آلومینیوم', 'نبشی آلومینیوم', 'تسمه آلومینیوم')) return 'aluProfileM';
    if (has('لاکینک')) return 'lockinkM';
    if (has('پلاستیک')) return 'plasticM2';
    if (has('شیت پلی', 'پلی‌کربنات')) return 'polySheet';
    return fallback || 'plasticM2';
  }
  if (sec === 'cooling') {
    if (has('فن اگزاست ۱٫۴', 'فن اگزاست 1.4')) return 'fan14';
    if (has('فن تخلیه', '۱×۱')) return 'fan10';
    if (has('پد سلولزی', 'پوشال')) return 'padM2';
    if (has('قاب بالای پد')) return 'padFrameM';
    if (has('پمپ پد')) return 'padPump';
    if (has('منبع پلی‌اتیلن')) return 'padTank';
    if (has('لوله‌کشی و اتصالات آب پد')) return 'padPlumbingSet';
    return fallback || 'padM2';
  }
  if (sec === 'fogger') {
    // انتخاب پمپ در موتور بر مبنای دبی (۱۳٫۵ یا ۲۰) انجام شده و item.key همان کلید قطعی است؛ از روی توان اسبِ عنوان حدس نمی‌زنیم.
    if (has('پمپ فشارقوی')) return fallback === 'fogPump135' || fallback === 'fogPump20' ? fallback : 'fogPump20';
    if (has('نازل')) return 'fogNozzle';
    if (has('ایستگاه فیلتراسیون', 'فیلتر')) return 'fogFilterSet';
    if (has('لوله پلی‌آمید', 'پلاستیک رول‌آپ')) return 'paRoll50';
    if (has('رول‌آپ کناری')) return 'rollupM';
    if (has('فن سیرکوله')) return 'circFan';
    if (has('دریچه سقفی')) return 'skylightM';
    if (has('منبع ذخیره')) return 'fogTank';
    if (has('شیر برقی')) return 'fogSolenoid';
    if (has('اتصالات و لوله‌کشی فوگر')) return 'fogFittingsSet';
    return fallback || 'fogNozzle';
  }
  if (sec === 'heating') {
    if (has('مشعل')) return 'burner';
    if (has('فن سانتریفیوژ', 'فن حلزونی')) return 'furnaceFan';
    if (has('دودکش')) return 'chimneyM';
    if (has('ترموستات')) return 'thermostatSet';
    if (has('کانال پلاستیکی')) return 'ductM';
    if (has('کوره')) return title.includes('۲۵۰') || title.includes('250') ? 'furnace250' : 'furnace300';
    return fallback || 'furnace300';
  }
  if (sec === 'materials') {
    // «بلوک سیمانی» (واحد عدد) از «سیمان ملات بلوک‌چینی» (واحد کیلوگرم) جدا می‌شود:
    // فقط عنوانی که هم «بلوک سیمانی» دارد و هم واحدش عدد است، بلوک است.
    if (has('بلوک سیمانی') && unit === 'عدد') return 'block';
    if (has('سیمان')) return 'cementBag';
    if (has('بتن')) return 'concreteM3';
    if (has('ماسه')) return 'sandKg';
    if (has('شن')) return 'gravelKg';
    if (has('بلوک')) return 'block';
    return fallback || 'concreteM3';
  }
  if (sec === 'install') return 'installPct';
  return fallback || 'skeletonKg';
}
// priceKey نمایشی در سایت قبلی: کلیدهای قدیمی معادل برای شرح پیش‌فاکتور حفظ می‌شوند.
// پلاستیک عمداً در DISPLAY_KEY نیست: کلید قدیمی E39 واحد کیلو داشت و موتور تومان/مترمربع می‌خواهد؛
// پس فیلد قیمت پلاستیک با کلید معنایی __v38_plasticM2 نمایش داده می‌شود.
const DISPLAY_KEY: Record<string, string> = {
  padM2: '__excel_E3', padTank: '__excel_E7', burner: '__excel_burner', furnace300: '__excel_furnace', furnace250: '__excel_furnace',
  concreteM3: 'concrete', block: 'blocks', fan14: '__excel_E9', fan10: '__excel_E10',
};
const displayKeyFor = (semantic: string) => DISPLAY_KEY[semantic] ?? `__v38_${semantic}`;
const SEMANTIC_TITLES: Record<string, { title: string; unit: string }> = {
  skeletonKg: { title: 'اسکلت گالوانیزه (کیلوگرم)', unit: 'کیلوگرم' },
  plasticM2: { title: 'پلاستیک گلخانه‌ای ۲۲۰ میکرون', unit: 'مترمربع' },
  polySheet: { title: 'شیت پلی‌کربنات ۲٫۱×۶', unit: 'شیت' },
  aluProfileM: { title: 'پروفیل پوشش (H/U آلومینیوم/گالوانیزه)', unit: 'متر' },
  tapeRoll: { title: 'نوار درزگیر پوشش', unit: 'حلقه' },
  profileM: { title: 'پروفیل گالوانیزه', unit: 'متر' },
  lockinkM: { title: 'لاکینک پوشش', unit: 'متر' },
  padM2: { title: 'پد سلولزی', unit: 'مترمربع' },
  coolerM2: { title: 'پوشال کولری', unit: 'مترمربع' },
  fan14: { title: 'فن اگزاست ۱۴۰×۱۴۰', unit: 'عدد' },
  fan10: { title: 'فن اگزاست ۱×۱', unit: 'عدد' },
  padFrameM: { title: 'قاب پد گالوانیزه', unit: 'متر' },
  padPump: { title: 'پمپ آب پد', unit: 'دستگاه' },
  padTank: { title: 'منبع آب سرمایش', unit: 'دستگاه' },
  padPlumbingSet: { title: 'لوله‌کشی و اتصالات آب پد', unit: 'ست' },
  skylightM: { title: 'پنجره سقفی', unit: 'متر' },
  fogPump20: { title: 'پمپ فشارقوی فوگر تا ۲۰ لیتر/دقیقه', unit: 'دستگاه' },
  fogPump135: { title: 'پمپ فشارقوی فوگر ۱۳٫۵ لیتر/دقیقه', unit: 'دستگاه' },
  fogNozzle: { title: 'نازل فوگر', unit: 'عدد' },
  fogFilterSet: { title: 'ایستگاه فیلتراسیون فوگر', unit: 'ست' },
  paRoll50: { title: 'لوله پلی‌آمید فوگر (رول ۵۰ متری)', unit: 'رول' },
  fogFittingsSet: { title: 'اتصالات و لوله‌کشی فوگر', unit: 'ست' },
  fogSolenoid: { title: 'شیر برقی فوگر', unit: 'عدد' },
  fogTank: { title: 'منبع ذخیره فوگر', unit: 'دستگاه' },
  circFan: { title: 'فن سیرکوله ۶۰', unit: 'عدد' },
  rollupM: { title: 'رول‌آپ و توری ضدحشره', unit: 'متر' },
  burner: { title: 'مشعل گازی', unit: 'دستگاه' },
  furnace300: { title: 'کوره هوای گرم ۳۰۰٬۰۰۰', unit: 'دستگاه' },
  furnace250: { title: 'کوره هوای گرم ۲۵۰٬۰۰۰', unit: 'دستگاه' },
  furnaceFan: { title: 'فن حلزونی کوره', unit: 'دستگاه' },
  chimneyM: { title: 'دودکش کوره', unit: 'متر' },
  thermostatSet: { title: 'ترموستات و متعلقات کوره', unit: 'ست' },
  ductM: { title: 'کانال پلاستیکی گرمایش', unit: 'متر' },
  concreteM3: { title: 'بتن فونداسیون', unit: 'مترمکعب' },
  cementBag: { title: 'سیمان (کیسه ۵۰ کیلویی)', unit: 'کیسه' },
  sandKg: { title: 'ماسه ملات', unit: 'کیلوگرم' },
  gravelKg: { title: 'شن بتن', unit: 'کیلوگرم' },
  block: { title: 'بلوک سیمانی', unit: 'عدد' },
  installPct: { title: 'نصب سازه و تجهیزات (درصد اقلام انتخابی)', unit: '%' },
};
export const v38PriceFields = Object.entries(SEMANTIC_TITLES).map(([semantic, info]) => ({ key: displayKeyFor(semantic), semanticKey: semantic, title: info.title, unit: info.unit }));

const SEC_TO_GROUP: Record<string, { id: QuoteId; title: string }> = {
  skeleton: { id: 'structure', title: 'اسکلت و اتصالات' },
  cover: { id: 'cover', title: 'پوشش' },
  cooling: { id: 'cooling', title: 'سرمایش پد و تجهیزات' },
  fogger: { id: 'mist', title: 'مه‌پاش' },
  heating: { id: 'heating', title: 'گرمایش' },
  materials: { id: 'construction', title: 'مصالح ساختمانی' },
  install: { id: 'installation', title: 'نصب' },
};
const GROUP_ORDER: QuoteId[] = ['structure', 'cover', 'fan', 'cooling', 'rollup', 'heating', 'mist', 'irrigation', 'construction', 'installation', 'transport'];

export function emptyQuote(issues: string[], metalType: MetalType): QuoteResult {
  return { groups: [], total: 0, squareMetres: 0, missing: [], issues, diagnostics: { padHeight: 0, padArea: 0, tankLitres: 0, heatingWatts: 0 }, metalFields: [], metalType };
}

export interface CalculateOptions { padProposalHeight?: number }

export function calculateQuote(p: Inputs, selected: Selection, climate: Climate, prices: Record<string, number>, profit: number, metalType: MetalType = 'plated', options?: CalculateOptions): QuoteResult {
  const errors = Object.values(dimensionErrors(p));
  if (errors.length > 0) return emptyQuote(errors, metalType);
  const issues = new Set<string>();
  if (selected.irrigation) issues.add('متره سیستم آبیاری منتظر فرمول‌ها و اقلام تأییدشده شهاب است؛ هنوز مقدار یا قیمت آبیاری محاسبه نشده است.');
  if (selected.transport) issues.add('هزینه حمل در متره v38 داخل مبلغ هر قلم لحاظ می‌شود و ردیف جدا ندارد؛ گروه ساخت و حمل حذف شد.');
  if (selected.rollup && !selected.mist) issues.add('رول‌آپ در موتور v38 فقط داخل سیستم فوگر محاسبه می‌شود؛ با تیک فوگر فعال می‌شود.');
  if (selected.fan && !selected.cooling) issues.add('فن تهویه در موتور v38 داخل سرمایش (پد/فوگر) محاسبه می‌شود؛ با تیک سرمایش یا مه‌پاش فعال می‌شود.');

  const corridorOn = hasCorridor(p);
  const corrW = corridorOn ? Math.max(0, layoutCorridorWidth(p)) : 0;
  if (corridorOn && corrW <= 0) issues.add('عرض کوریدور معکوس را بیشتر از صفر وارد کنید.');
  if (p.reverseCorridor && p.length > 40 && p.length <= 45) issues.add('کوریدور معکوس در v38 فقط برای طول بالای ۴۵ متر فعال می‌شود.');

  const coverBody: string = p.coveringMaterial === 'plastic-roof-and-walls' ? 'plastic' : 'poly';
  const coolingKind: string = selected.cooling ? 'pad' : selected.mist ? 'fogger' : 'none';
  const humidRegion = climate.region === 'hot-humid';
  const furnaceCap = (climate.burnerPower ?? 300000) >= 300000 ? 300000 : 250000;
  const installPctUser = userPrice(prices, 'installPct');
  const includeSections = {
    skeleton: !!selected.structure,
    cover: !!selected.cover,
    cooling: !!selected.cooling,
    // در اقلیم شرجی موتور پد را به فوگر تبدیل می‌کند؛ پس تیک سرمایش باید گروه فوگر را هم فعال کند.
    fogger: !!selected.mist || (humidRegion && !!selected.cooling),
    heating: !!selected.heating,
    materials: !!selected.construction,
    install: !!selected.installation,
  };
  // موتور v38 طول ورودی کاربر را می‌گیرد و خودش نیم‌طول‌ها و طول واقعی را می‌سازد (۵۰ با عرض ۵ ← ۴۹).
  const engineLength = p.length;
  const v38Inputs: Record<string, unknown> = {
    length: engineLength, span: p.width, bays: p.spans, gutter: p.columnHeight,
    model: p.structure === 'iranian' ? 'iranian' : 'spanish',
    pipeType: metalType === 'plated' ? 'آبکاری' : 'ورق فابریک',
    coverBody, coverRoof: 'plastic', uv: climate.uv === '5%' ? '5%' : '10%',
    cooling: coolingKind, climate: humidRegion ? 'hot-humid' : 'hot-dry',
    heating: selected.heating ? 'furnace' : 'none', furnaceCap,
    installPct: installPctUser !== undefined ? installPctUser : 18,
    concrete: 'ready', fanSize: '1.4',
    includeSections,
    corridorWidth: corrW > 0 ? corrW : 5,
    corridorEnabled: corridorOn && corrW > 0,
    outdoorTemp: -15, indoorTemp: 18,
    skylight: !!p.skylight, skylightButterfly: p.skylightButterfly ? true : p.skylight ? false : undefined,
    skylightPattern: 'all', skylightSpans: p.skylightSpans,
    roofExhaust: selected.cooling ? 'half' : 'none',
    padProposalHeight: options?.padProposalHeight ?? 0,
  };
  if (p.skylight && p.skylightSpans !== undefined && p.skylightSpans !== null && p.skylightSpans < p.spans) {
    issues.add('در v38 پنجره سقفی روی همه دهانه‌ها محاسبه می‌شود؛ تعداد دهانه جزئی هنوز رابطه تأییدشده ندارد.');
  }
  // قیمت‌های معنایی برای موتور: قیمت کاربر (معنایی یا قدیمی) وگرنه پیش‌فرض v38.
  const defaults = defaultPrices() as Record<string, number>;
  const enginePrices: Record<string, number> = { ...defaults };
  for (const semantic of Object.keys(SEMANTIC_TITLES)) {
    const v = userPrice(prices, semantic);
    if (v !== undefined) enginePrices[semantic] = v;
  }
  // قیمت‌های مستقیم کاربر با کلید معنایی که در SEMANTIC_TITLES نیستند هم عبور می‌کنند.
  for (const [key, value] of Object.entries(prices)) {
    if (!key.startsWith('__') && !key.startsWith('columns') && defaults[key] !== undefined) enginePrices[key] = value;
  }
  const calc: V38Result = computeMetre38(v38Inputs, enginePrices);
  const descriptions = proformaDescriptions38(calc, v38Inputs);

  const profitFactor = 1 + Math.max(0, profit) / 100;
  const byGroup = new Map<QuoteId, Material[]>();
  const missing: Material[] = [];
  const addMaterial = (groupId: QuoteId, material: Material, semantic: string) => {
    const list = byGroup.get(groupId) ?? [];
    list.push(material);
    byGroup.set(groupId, list);
    if (!hasUserPrice(prices, material.priceKey, semantic)) missing.push(material);
  };

  for (const item of calc.items) {
    const mapped = SEC_TO_GROUP[item.sec];
    if (!mapped) continue;
    const semantic = semanticKeyForItem(item.sec, item.title, item.key, item.unit);
    const priceKey = displayKeyFor(semantic);
    // منبع لجستیک: طول قطعه از شرح موتور یا مقدار (الگوی «طول X متر» برای اسنپ‌شات قدیمی).
    const sourceParts: string[] = [];
    if (item.desc) sourceParts.push(item.desc);
    if (item.unit === 'متر' || item.unit === 'مترمربع') sourceParts.push(`طول ${item.qty} متر`);
    const material: Material = {
      id: `${mapped.id}-${byGroup.get(mapped.id)?.length ?? 0}`,
      title: item.title, unit: item.unit, qty: item.qty, priceKey,
      source: sourceParts.join(' · ') || item.section, rate: item.price, amount: item.amount, desc: item.desc,
    };
    addMaterial(mapped.id, material, semantic);
  }
  // گروه فن قدیمی: فن‌های v38 داخل سرمایش‌اند؛ اگر فقط فن تیک خورده و سرمایش خاموش است گروه خالی نمی‌سازیم (هشدار بالا).
  // مساحت از طول واقعی موتور (با کسر یک متر در کوریدور ۵۰×۵) می‌آید، نه از جمع قدیمی طول+عرض.
  const squareMetres = Number((calc.inputs as Record<string, unknown>).area ?? area(p)) || area(p);
  const groups: QuoteGroup[] = GROUP_ORDER.filter(id => byGroup.has(id)).map(id => {
    const materials = byGroup.get(id) ?? [];
    const base = materials.reduce((sum, m) => sum + m.amount, 0);
    const amount = base * profitFactor;
    return { id, title: quoteItems.find(i => i.id === id)?.title ?? id, materials, base, amount, rate: squareMetres > 0 ? amount / squareMetres : 0 };
  });
  // عنوان گروه پوشش/اسکلت از quoteItems برای سازگاری با UI قدیمی.
  for (const group of groups) group.title = quoteItems.find(i => i.id === group.id)?.title ?? group.title;
  if (groups.find(g => g.id === 'cooling')) groups.find(g => g.id === 'cooling')!.title = 'سرمایش پد و تجهیزات';
  if (groups.find(g => g.id === 'mist')) groups.find(g => g.id === 'mist')!.title = 'مه‌پاش';

  const meta = calc.meta as Record<string, any>;
  const coolingMeta = (meta.cooling ?? {}) as Record<string, any>;
  const heatingMeta = (meta.heating ?? {}) as Record<string, any>;
  const diagnostics: QuoteDiagnostics = {
    padHeight: Number(coolingMeta.padH ?? 0) || 0,
    padArea: Number(coolingMeta.padArea ?? 0) || 0,
    tankLitres: Number(coolingMeta.tankWork ?? coolingMeta.tankSize ?? 0) || 0,
    heatingWatts: heatingMeta.totalKW ? Number(heatingMeta.totalKW) * 1000 : 0,
    padProposals: Array.isArray(coolingMeta.padProposals) ? coolingMeta.padProposals : undefined,
    sciArea: coolingMeta.sciArea !== undefined ? Number(coolingMeta.sciArea) : undefined,
    devPct: coolingMeta.devPct !== undefined ? Number(coolingMeta.devPct) : undefined,
    warn: coolingMeta.warn !== undefined ? !!coolingMeta.warn : undefined,
    tankSize: coolingMeta.tankSize !== undefined ? Number(coolingMeta.tankSize) : undefined,
    heatingKcal: heatingMeta.kcal !== undefined ? Number(heatingMeta.kcal) : undefined,
    furnaceCount: heatingMeta.count !== undefined ? Number(heatingMeta.count) : undefined,
    plasticBuyArea: meta.plastic?.totals ? Number(meta.plastic.totals.list2 ?? meta.plastic.totals.list1 ?? 0) : undefined,
    corridorRealLength: calc.inputs.corridorActive ? Number(calc.inputs.realTotalLen ?? 0) : undefined,
  };
  // metalFields: برای سازگاری quotePriceFields؛ قیمت‌ها معنایی‌اند و فیلد فلزی جدا لازم نیست.
  const metalFields: { key: string; title: string; unit: string }[] = [];
  const total = groups.reduce((sum, g) => sum + g.amount, 0);
  return {
    groups, total, squareMetres, missing, issues: [...issues], diagnostics, metalFields, metalType,
    v38: {
      inputs: calc.inputs as Record<string, unknown>, items: calc.items, buy: calc.buy, meta: calc.meta as Record<string, unknown>,
      subtotal: calc.subtotal, installAmount: calc.installAmount, installPerM2: calc.installPerM2, fabAmount: calc.fabAmount, buyTotal: calc.buyTotal,
      descriptions,
    },
  };
}
