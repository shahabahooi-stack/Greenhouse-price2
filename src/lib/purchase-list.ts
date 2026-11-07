import type { QuoteResult } from './workbook-metrage';
import { priceCategory, priceSections } from './price-catalogue';

export interface PurchaseItem {
  id: string;
  title: string;
  unit: string;
  qty: number;
  section: string;
  sectionTitle: string;
  uses: string[];
  sources: string[];
}

function normalizeTitle(title: string): string {
  return title.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/٫/g, '.')
    .replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim();
}

// Explicit dimensions identify steel, never a shared rate or guessed diameter.
function productTitle(title: string): string {
  const normalized = normalizeTitle(title);
  const mode = normalized.match(/\s*—\s*(ورق فابریک|آبکاری شده)\s*$/)?.[0] ?? '';
  const body = mode ? normalized.slice(0, -mode.length).trim() : normalized;
  const number = '\\d+(?:\\.\\d+)?';
  const pipe = body.match(new RegExp(`^لوله\\s+(${number})\\s*(?:[*×]\\s*|ضخامت\\s*)(${number})(?:\\s|$)`));
  const profile = body.match(new RegExp(`^پروفیل\\s+(${number})\\s*[*×]\\s*(${number})\\s*[*×]\\s*(${number})(?:\\s|$)`));
  if (pipe) return `لوله ${pipe[1]} ضخامت ${pipe[2]}${mode}`;
  if (profile) return `پروفیل ${profile[1]} × ${profile[2]} ضخامت ${profile[3]}${mode}`;
  return normalized;
}
export function purchaseItems(quote: QuoteResult): PurchaseItem[] {
  const items = new Map<string, PurchaseItem>();
  for (const group of quote.groups) {
    if (group.id === 'installation' || group.id === 'transport') continue;
    for (const material of group.materials) {
      const [category] = priceCategory({ key: material.priceKey, title: material.title, unit: material.unit });
      if (category === 'services' || !Number.isFinite(material.qty) || material.qty <= 0) continue;
      const sheet = /^__sheet_([236])mm$/.exec(material.priceKey);
      const title = sheet ? `ورق گالوانیزه ${sheet[1]} میل اتصالات` : productTitle(material.title);
      const section = category;
      const id = JSON.stringify([title, material.unit]);
      const use = `${group.title} · ${material.title}`;
      const existing = items.get(id);
      if (existing) {
        existing.qty += material.qty;
        if (!existing.uses.includes(use)) existing.uses.push(use);
        if (!existing.sources.includes(material.source)) existing.sources.push(material.source);
      } else {
        items.set(id, { id, title, unit: material.unit, qty: material.qty, section,
          sectionTitle: priceSections.find(s => s.id === category)?.title ?? 'سایر اقلام',
          uses: [use], sources: [material.source] });
      }
    }
  }
  return [...items.values()].sort((a, b) => {
    const rank = (section: string) => section === 'corridor' ? priceSections.length : priceSections.findIndex(s => s.id === section);
    return rank(a.section) - rank(b.section);
  });
}

export function purchaseCsv(items: PurchaseItem[], project: string, issues: string[]): string {
  const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const rows: (string | number)[][] = [
    ['کیان کشت یاران توس — لیست خرید'], ['پروژه', project],
    ['وضعیت', issues.length ? 'پیش‌نویس — نیازمند بازبینی متره' : 'بر اساس متره فعلی'],
    ...issues.map(issue => ['نیازمند بازبینی', issue]),
    ['ردیف', 'بخش', 'شرح کالا', 'مقدار', 'واحد', 'محل مصرف'],
    ...items.map((item, index) => [index + 1, item.sectionTitle, item.title, item.qty, item.unit, item.uses.join('؛ ')]),
    ['توضیح', 'وزن ورق خام قبل از پانچ و بدون پرت برش است؛ گردکردن خرید و ابعاد شاخه یا ورق اضافه نشده است.'],
  ];
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n');
}

export function purchaseText(items: PurchaseItem[], project: string, issues: string[]): string {
  const fa = (value: number) => new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 6 }).format(value);
  return ['کیان کشت یاران توس | لیست خرید', project,
    issues.length ? 'پیش‌نویس — نیازمند بازبینی متره' : 'بر اساس متره فعلی',
    ...issues.map(issue => `⚠ ${issue}`),
    ...items.map((item, index) => `${fa(index + 1)}. ${item.title} | ${fa(item.qty)} ${item.unit} | ${item.sectionTitle}\nمحل مصرف: ${item.uses.join('؛ ')}`),
    'وزن ورق خام قبل از پانچ و بدون پرت برش است. ابعاد شاخه و ورق و گردکردن خرید لحاظ نشده است.',
  ].join('\n');
}