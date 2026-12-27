import type { Inputs } from './metrage';
import { area } from './metrage';
import type { Material, QuoteGroup, QuoteResult } from './workbook-metrage';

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

function proformaMaterialLabel(material: Material, inputs?: Inputs) {
  const title = material.title.replace(/\s+—\s*(ورق فابریک|آبکاری‌شده).*$/, '').trim();
  if (title.startsWith('پروفیل ۸۰×۸۰')) {
    const base = 'پروفیل ۸۰ در ۸۰ دو میل پایه‌های گلخانه';
    if (inputs) {
      const height = inputs.columnHeight + 0.7;
      return `${base} به ارتفاع ${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(height)} متر`;
    }
    return base;
  }
  if (title.startsWith('پروفیل ۷۰×۷۰')) return 'پروفیل ۷۰ در ۷۰ دو میل پروفیل‌های نما';
  if (title.startsWith('لوله ۶۰ ضخامت ۱٫۵ میل کمان')) return 'لوله ۶۰ یک‌ونیم میل کمان گلخانه';
  if (title.startsWith('لوله ۶۰ ضخامت ۲ میل بادبند')) return 'لوله ۶۰ دو میل بادبند نما';
  if (title.startsWith('پروفیل ۶۰×۶۰')) return 'پروفیل ۶۰ در ۶۰ دو میل بادبند K و V';
  if (title.startsWith('لوله ۴۲ ضخامت ۲ میل ساپورت')) return 'لوله ۴۲ دو میل ساپورت';
  if (title.startsWith('لوله ۴۲ ضخامت ۲ میل سرانداز')) return 'لوله ۴۲ دو میل سرانداز راس';
  if (title.startsWith('لوله ۳۲ ضخامت ۱٫۵ میل سرانداز')) return 'لوله ۳۲ یک‌ونیم میل سرانداز میانی (دو خط)';
  if (title.startsWith('لوله ۳۲ ضخامت ۱٫۵ میل دست')) return 'لوله ۳۲ یک‌ونیم میل دست‌های کمان';
  if (title.startsWith('لوله ۳۲ ضخامت ۲ میل پلاستیک')) return 'لوله ۳۲ دو میل پلاستیک‌کش‌های گلخانه';
  if (title.startsWith('پروفیل ترکیبی')) return 'پروفیل ترکیبی ۱٫۲۵ میل دیواره‌ها';
  if (title.startsWith('قفل فنر')) return 'قفل فنر زیر ناودان و نوک تاج';
  if (title.startsWith('تعداد بست سر ستون')) return 'بست سرستون یک‌طرفه و دوطرفه با ورق سه میل گالوانیزه';
  if (title.startsWith('تعداد فلنچ سفت کن پلاستیک')) return title.replace('تعداد فلنچ سفت کن پلاستیک', 'فلنچ سفت‌کن پلاستیک‌کش');
  if (title.startsWith('تعداد ابتدای خط ناودان')) return title.replace('تعداد ابتدای خط ناودان', 'اتصال ابتدای خط ناودان');
  if (title.startsWith('تعداد انتهای خط ناودان')) return title.replace('تعداد انتهای خط ناودان', 'اتصال انتهای خط ناودان');
  if (title.startsWith('تعداد شاخه میلگرد')) return 'میلگرد ۱٫۶ میل بادبند خطی';
  if (title.startsWith('ناودانی ۹ خم')) return 'ناودانی ۹ خم سطح صاف (۵۰ سانتی‌متر) ضخامت ۲ میل';
  return title;
}

function proformaGroupDescription(group: QuoteGroup, inputs?: Inputs) {
  return [...new Set(group.materials.map((material) => proformaMaterialLabel(material, inputs)).filter(Boolean))].join('، ');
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
        ? coveringMaterial === 'plastic-roof-and-walls'
          ? 'پوشش سقف و بدنه پلاستیک؛ متره بدنه نیازمند تعیین رابطه و تأیید است.'
          : 'پوشش سقف پلاستیک و بدنه پلی‌کربنات'
        : proformaGroupDescription(group, inputs),
    }));
  return { squareMetres: quote.squareMetres, rows, unitTotal: rows.reduce((sum, row) => sum + row.rate, 0), total: rows.reduce((sum, row) => sum + row.amount, 0) };
}