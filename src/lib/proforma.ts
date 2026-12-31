import type { Inputs } from './metrage';
import { area } from './metrage';
import type { Material, QuoteGroup, QuoteResult } from './workbook-metrage';
import { BRANDS, heatingEquipmentText, standardTankLitres } from './equipment-sizing';

export const proformaItems = [
  { id: 'structure', title: 'اسکلت' },
  { id: 'cover', title: 'پوشش' },
  { id: 'fan', title: 'فن' },
  { id: 'cooling', title: 'سرمایش' },
  { id: 'heating', title: 'گرمایش' },
  { id: 'irrigation', title: 'آبیاری' },
  { id: 'rollup', title: 'رول آپ' },
  { id: 'lighting', title: 'روشنایی' },
  { id: 'hydroponics', title: 'بستر کشت هیدروپونیک' },
] as const;

// The calculator/admin prices are in toman; the official company form uses rial.
export function proformaAmounts(p: Inputs, prices: Record<string, number>, structureTotal: number) {
  const squareMetres = area(p);
  const rows = proformaItems.map(item => {
    const entered = prices[`__invoice_${item.id}`];
    const tomanRate = entered ?? (item.id === 'structure' && squareMetres > 0 ? structureTotal / squareMetres : 0);
    const rate = Math.round(Math.max(0, tomanRate) * 10);
    return { ...item, rate, amount: Math.round(rate * squareMetres) };
  });
  return { squareMetres, rows, unitTotal: rows.reduce((sum, row) => sum + row.rate, 0), total: rows.reduce((sum, row) => sum + row.amount, 0) };
}

type QuoteDiagnostics = QuoteResult['diagnostics'];

function formatFaNumber(n: number, maxFrac = 2) {
  return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: maxFrac }).format(n);
}

function parseDigits(value: string) {
  const normalized = value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٬,]/g, '');
  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : NaN;
}

function toPersianDigits(value: string) {
  return value.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.charAt(Number(d)));
}

function qtyText(qty: number) {
  return formatFaNumber(qty, Number.isInteger(qty) ? 0 : 2);
}

// توضیح با تعداد و واحد برای همهٔ گروه‌ها به‌جز اسکلت.
function countedDescription(materials: Material[], inputs?: Inputs) {
  const merged = new Map<string, { qty: number; unit: string; label: string }>();
  for (const material of materials) {
    const label = proformaMaterialLabel(material, inputs);
    if (!label || !Number.isFinite(material.qty) || material.qty <= 0) continue;
    const key = `${label}|${material.unit}`;
    const existing = merged.get(key);
    if (existing) existing.qty += material.qty;
    else merged.set(key, { qty: material.qty, unit: material.unit, label });
  }
  return [...merged.values()]
    .map(({ qty, unit, label }) => `${qtyText(qty)}${unit && unit !== 'مجموع' ? ` ${unit}` : ''} ${label}`)
    .join('، ');
}

function heatingDescription(group: QuoteGroup) {
  const burner = group.materials.find((m) => m.priceKey === '__excel_burner') ?? group.materials.find((m) => /مشعل/.test(m.title));
  const furnace = group.materials.find((m) => m.priceKey === '__excel_furnace') ?? group.materials.find((m) => /کوره/.test(m.title));
  // در v38 ظرفیت مشعل از عنوان کوره خوانده می‌شود (عنوان مشعل «GNG 90-3» عدد ظرفیت ندارد).
  const furnaceCap = furnace ? parseDigits(furnace.title) : NaN;
  const sized = (material?: Material) => {
    if (!material) return undefined;
    const capacityKcal = parseDigits(material.title);
    return Number.isFinite(capacityKcal) && capacityKcal > 0 ? { qty: material.qty, capacityKcal } : undefined;
  };
  const burnerSize = sized(burner);
  const furnaceSize = sized(furnace) ?? (Number.isFinite(furnaceCap) && furnaceCap > 0 && furnace ? { qty: furnace.qty, capacityKcal: furnaceCap } : undefined);
  // عنوان مشعل v38 («GNG 90-3») ظرفیت واقعی ندارد؛ عدد خوانده‌شده از آن مدل دستگاه است نه کیلوکالری.
  if (burner && furnaceSize && (!burnerSize || burnerSize.capacityKcal < 10000)) return heatingEquipmentText({ qty: burner.qty, capacityKcal: furnaceSize.capacityKcal }, furnaceSize);
  if (burnerSize) return heatingEquipmentText(burnerSize, furnaceSize);
  const labels = [...new Set(group.materials.map((m) => proformaMaterialLabel(m)).filter(Boolean))];
  return labels.length ? labels.join('، ') : 'مشعل گازی و کوره هوای گرم';
}

function coolingDescription(group: QuoteGroup, diag?: QuoteDiagnostics) {
  const padHeight = diag?.padHeight ?? 0;
  const padArea = diag?.padArea ?? 0;
  const tankLitres = diag?.tankLitres ?? 0;
  const tankSize = standardTankLitres(tankLitres);
  const labels = group.materials.map((material) => {
    if (material.priceKey === '__excel_E3') {
      const parts = [`پد سلولزی مارک ${BRANDS.coolingPad}`];
      if (padHeight > 0) parts.push(`به ارتفاع ${formatFaNumber(padHeight, 1)} متر`);
      if (padArea > 0) parts.push(`با سطح ${formatFaNumber(padArea, 1)} متر مربع`);
      return parts.join(' ');
    }
    if (material.priceKey === '__excel_E7') {
      if (tankSize > 0) return `${qtyText(material.qty)} عدد منبع آب سرمایش ${formatFaNumber(tankSize, 0)} لیتری (حجم محاسبه‌شده ${formatFaNumber(Math.ceil(tankLitres), 0)} لیتر)`;
    }
    return countedDescription([material]);
  });
  return [...new Set(labels.filter(Boolean))].join('، ');
}

function coverDescription(group: QuoteGroup, coveringMaterial: Inputs['coveringMaterial'], inputs?: Inputs) {
  const text = countedDescription(group.materials, inputs);
  // پلاستیک فقط وقتی بدنه را هم می‌پوشاند که نوع پوشش تمام‌پلاستیک باشد؛ در حالت پلی‌کربناتی بدنه، پلاستیک مخصوص سقف است.
  return coveringMaterial === 'plastic-roof-and-walls' ? text : text.replace(/پلاستیک سقف و بدنه/g, 'پلاستیک سقف');
}

const PHRASES: [RegExp, string][] = [
  [/^تعداد پایه نازل$/, 'پایه نازل'],
  [/^تعداد نازل$/, 'نازل'],
  [/^تعداد سه راه$/, 'سه‌راه'],
  [/^تعداد ته خط$/, 'ته‌خط'],
  [/^متراژ شلنگ$/, 'شلنگ'],
  [/^تعداد پرس شلنگ$/, 'پرس شلنگ'],
  [/^تعداد قاب زیر فن ها$/, 'قاب زیر فن‌ها'],
  [/^تعداد فلنچ سفت کن پلاستیک/, 'فلنچ سفت‌کن پلاستیک‌کش'],
  [/^تعداد ابتدای خط ناودان/, 'اتصال ابتدای خط ناودان'],
  [/^تعداد انتهای خط ناودان/, 'اتصال انتهای خط ناودان'],
  [/^تعداد شاخه میلگرد.*/, 'میلگرد ۱٫۶ میل بادبند خطی'],
  [/^وزن پلاستیک کل$/, 'پلاستیک سقف و بدنه'],
  [/^وزن کل آلومینیوم$/, 'آلومینیوم'],
  [/^تعداد برگ پلی کربنات$/, 'ورق پلی‌کربنات'],
  [/^تعداد پیچ خودکار$/, 'پیچ خودکار'],
  [/^تعداد پیچ رولپلاک$/, 'پیچ رولپلاک'],
  [/^تعداد فنر روکشدار$/, 'فنر روکش‌دار'],
  [/^نصب مه‌پاش \(مبلغ ثابت\)$/, 'نصب مه‌پاش'],
  [/^منبع آب$/, 'منبع آب مه‌پاش'],
  [/^پمپ$/, 'پمپ آب پد'],
  [/^تعداد بست سر ستون.*/, 'بست سرستون یک‌طرفه و دوطرفه با ورق سه میل گالوانیزه'],
  [/^تعداد /, ''],
];

const TYPO_FIXES: [RegExp, string][] = [
  [/رانو/g, 'زانو'],
  [/سه تکه/g, 'سه‌تکه'],
  [/پلاستیک کش/g, 'پلاستیک‌کش'],
  [/فن ها/g, 'فن‌ها'],
  [/سر ستون/g, 'سرستون'],
  [/سر انداز/g, 'سرانداز'],
  [/ته خط/g, 'ته‌خط'],
  [/کرپی ها/g, 'کرپی‌ها'],
  [/یک طرفه/g, 'یک‌طرفه'],
  [/آببند/g, 'آب‌بند'],
  [/روکشدار/g, 'روکش‌دار'],
  [/پلی کربنات/g, 'پلی‌کربنات'],
  [/بستU/g, 'بست U'],
  [/سرستون ب کمان/g, 'سرستون به کمان'],
  [/([۰-۹])به/g, '$1 به'],
  [/([۰-۹])سانت/g, '$1 سانت'],
  [/·/g, '،'],
  [/ضخامت ۲ میل/g, 'دو میل'],
  [/ضخامت ۱٫۵ میل/g, 'یک‌ونیم میل'],
  [/ضخامت ۱٫۲۵ میل/g, '۱٫۲۵ میل'],
];

function smartTitle(raw: string) {
  let text = raw.replace(/\s+—\s*(ورق فابریک|آبکاری‌شده).*$/, '').trim();
  for (const [pattern, replacement] of PHRASES) text = text.replace(pattern, replacement);
  text = text
    .replace(/(\d)\s*[*x×]\s*(\d)/g, '$1×$2')
    .replace(/(\d+)\.(\d+)/g, '$1٫$2')
    .replace(/(\d+)به(\d+)/g, '$1 به $2')
    .replace(/بازویی(\d)/g, 'بازویی $1');
  text = toPersianDigits(text);
  for (const [pattern, replacement] of TYPO_FIXES) text = text.replace(pattern, replacement);
  return text.replace(/\s+/g, ' ').replace(/\s+،\s*/g, '، ').trim();
}

function proformaMaterialLabel(material: Material, inputs?: Inputs) {
  const finishMatch = material.title.match(/—\s*(ورق فابریک|آبکاری‌شده)/);
  const finish = finishMatch ? (finishMatch[1] === 'ورق فابریک' ? 'ورق فابریک گالوانیزه' : 'ورق آبکاری‌شده گالوانیزه') : '';
  const raw = material.title.replace(/\s+—\s*(ورق فابریک|آبکاری‌شده).*$/, '').trim();
  const withFinish = (label: string) => (finish ? `${label}، ${finish}` : label);

  if (raw.startsWith('فن اگزاست ۱۴۰×۱۴۰')) return `فن اگزاست ۱۴۰×۱۴۰ مارک ${BRANDS.exhaustFan}`;
  if (raw.startsWith('پروفیل ۸۰×۸۰')) {
    const base = 'پروفیل ۸۰ در ۸۰ دو میل پایه‌های گلخانه';
    const height = inputs ? ` به ارتفاع ${formatFaNumber(inputs.columnHeight + 0.7, 1)} متر` : '';
    return `${base}${height}${finish ? `، ${finish}` : ''}`;
  }
  if (raw.startsWith('پروفیل ۷۰×۷۰')) return withFinish('پروفیل ۷۰ در ۷۰ دو میل پروفیل‌های نما');
  if (raw.startsWith('لوله ۶۰ ضخامت ۱٫۵ میل کمان')) return withFinish('لوله ۶۰ یک‌ونیم میل کمان گلخانه');
  if (raw.startsWith('لوله ۶۰ ضخامت ۲ میل بادبند')) return withFinish('لوله ۶۰ دو میل بادبند نما');
  if (raw.startsWith('پروفیل ۶۰×۶۰')) return withFinish('پروفیل ۶۰ در ۶۰ دو میل بادبند K و V');
  if (raw.startsWith('لوله ۴۲ ضخامت ۲ میل ساپورت')) return withFinish('لوله ۴۲ دو میل ساپورت');
  if (raw.startsWith('لوله ۴۲ ضخامت ۲ میل سرانداز')) return withFinish('لوله ۴۲ دو میل سرانداز راس');
  if (raw.startsWith('لوله ۳۲ ضخامت ۱٫۵ میل سرانداز')) return withFinish('لوله ۳۲ یک‌ونیم میل سرانداز میانی (دو خط)');
  if (raw.startsWith('لوله ۳۲ ضخامت ۱٫۵ میل دست')) return withFinish('لوله ۳۲ یک‌ونیم میل دست‌های کمان');
  if (raw.startsWith('لوله ۳۲ ضخامت ۲ میل پلاستیک')) return withFinish('لوله ۳۲ دو میل پلاستیک‌کش‌های گلخانه');
  if (raw.startsWith('لوله ۳۲ ضخامت ۲ رول آپ')) return withFinish('لوله ۳۲ دو میل رول آپ');
  if (raw.startsWith('لوله ۳۲ ضخامت ۱٫۵ رول آپ')) return withFinish('لوله ۳۲ یک‌ونیم میل رول آپ');
  if (raw.startsWith('پروفیل ترکیبی')) return 'پروفیل ترکیبی ۱٫۲۵ میل دیواره‌ها';
  if (raw.startsWith('قفل فنر')) return 'قفل فنر زیر ناودان و نوک تاج';
  if (raw.startsWith('ناودانی ۹ خم')) return 'ناودانی ۹ خم سطح صاف (۵۰ سانتی‌متر) ضخامت ۲ میل گالوانیزه';
  if (raw === 'پروفیل U') return withFinish('پروفیل U (ناودانی) دیواره‌ها');
  if (raw.startsWith('لوله ۴۲ ضخامت ۲ بست پلاستیک')) return withFinish('لوله ۴۲ دو میل بست پلاستیک‌کش');

  let label = smartTitle(raw);
  if (label.includes('ورق') && !label.includes('گالوانیزه')) label = `${label} گالوانیزه`;
  if (finish && !label.includes('گالوانیزه')) label = withFinish(label);
  return label;
}

function proformaGroupDescription(group: QuoteGroup, inputs?: Inputs, diag?: QuoteDiagnostics) {
  if (group.id === 'heating') return heatingDescription(group);
  if (group.id === 'cooling') return coolingDescription(group, diag);
  if (group.id === 'corridor') {
    const labels = [...new Set(group.materials.map((material) => proformaMaterialLabel(material, inputs).replace(/^پنجره سقفی،\s*/, '')).filter(Boolean))];
    return `پنجره سقفی: ${labels.join('، ')}`;
  }
  // اسکلت فقط نام متریال و ضخامت را دارد؛ بدون تعداد و وزن.
  if (group.id === 'structure') {
    // در v38 اسکلت یک قلم کیلویی تجمیعی است؛ شرح توصیفی موتور (desc) خواناتر از عنوان کیلویی است.
    const described = group.materials.map((material) => material.desc?.trim()).filter(Boolean);
    if (described.length) return [...new Set(described)].join('، ');
    return [...new Set(group.materials.map((material) => proformaMaterialLabel(material, inputs)).filter(Boolean))].join('، ');
  }
  return countedDescription(group.materials, inputs);
}

export function quoteProformaAmounts(
  quote: QuoteResult,
  coveringMaterial: Inputs["coveringMaterial"] = "plastic-roof-polycarbonate-walls",
  inputs?: Inputs,
) {
  const rows = quote.groups
    .filter(group => group.id !== 'transport')
    .map(group => ({
      id: group.id,
      title: group.title,
      rate: Math.round(group.rate * 10),
      amount: Math.round(group.amount * 10),
      description: group.id === 'cover'
        ? coverDescription(group, coveringMaterial, inputs)
        : proformaGroupDescription(group, inputs, quote.diagnostics),
    }));
  return { squareMetres: quote.squareMetres, rows, unitTotal: rows.reduce((sum, row) => sum + row.rate, 0), total: rows.reduce((sum, row) => sum + row.amount, 0) };
}
