import type { QuoteResult, SheetStock } from './workbook-metrage';
import type { Piece } from './metrage';
import { priceCategory, priceSections } from './price-catalogue';

export const MARKET_SHEET_LENGTH_M = 2;
export const MARKET_SHEET_WIDTH_M = 1;
export const MARKET_SHEET_AREA_M2 = MARKET_SHEET_LENGTH_M * MARKET_SHEET_WIDTH_M;

export interface PurchaseItem {
  id: string;
  title: string;
  unit: string;
  qty: number;
  pieces: Piece[];
  sheets?: { count: number; thicknessMm: number };
  padRollHeight?: number;
  section: string;
  sectionTitle: string;
  uses: string[];
  sources: string[];
}

export type PurchaseListBasis = 'v38' | 'legacy';

const V38_PURCHASE_NOTE = 'مقادیر این فهرست برآورد خرید موتور v38 هستند؛ بسته به قلم ممکن است گردکردن و فرض‌های شاخه، رول یا برش در آن‌ها لحاظ شده باشد و نمی‌توان پرت همه اقلام را یکسان یا صفر فرض کرد. مشخصات و یادداشت هر ردیف را پیش از سفارش بررسی کنید.';
const LEGACY_PURCHASE_NOTE = 'ورق اتصالات با حدود ۱۰٪ پرت تولید لحاظ شده است. مقدار اقلام شمارشی و کیلویی به عدد کامل و به سمت بالا گرد شده است؛ ابعاد شاخه و ورق اضافه نشده است.';
export const purchaseListNote = (basis: PurchaseListBasis) => basis === 'v38' ? V38_PURCHASE_NOTE : LEGACY_PURCHASE_NOTE;

const fa = (value: number, digits = 6) => new Intl.NumberFormat('fa-IR', { maximumFractionDigits: digits }).format(value);

// اقلام شمارشی به عدد کامل و به سمت بالا گرد می‌شوند تا خرید کم نیاید
const COUNT_UNITS = new Set(['عدد', 'قطعه', 'دستگاه', 'شاخه', 'برگ', 'جفت', 'حلقه', 'قاب', 'بسته', 'پاکت', 'کارتن', 'مجموعه']);
const KG_UNITS = new Set(['کیلو', 'کیلوگرم']);
export const isCountUnit = (unit: string) => COUNT_UNITS.has(unit.trim());
export const isKgUnit = (unit: string) => KG_UNITS.has(unit.trim());
export const purchaseQuantity = (qty: number, unit: string) => (isCountUnit(unit) || isKgUnit(unit)) ? Math.ceil(qty - 1e-9) : qty;

export const PAD_BLOCK_WIDTH_M = 0.6;
// تعداد بلوک پد ۶۰ سانتی مورد نیاز از مساحت پد و ارتفاع رول
export function padBlockSummary(padRollHeight: number | undefined, qty: number): string {
  if (!padRollHeight || !Number.isFinite(padRollHeight) || padRollHeight <= 0 || !Number.isFinite(qty) || qty <= 0) return '';
  const blocks = Math.ceil(qty / (PAD_BLOCK_WIDTH_M * padRollHeight) - 1e-9);
  return blocks > 0 ? `${fa(blocks, 0)} بلوک ۶۰ سانتی` : '';
}

// تعداد قطعات با اندازهٔ همان المان در محاسبات (مثلاً ۳۶ قطعه ۴٫۷ متری)
export function pieceSummary(pieces: Piece[]): string {
  return pieces.map(piece => `${fa(Math.ceil(piece.count - 1e-9), 0)} قطعه ${fa(piece.length, 4)} متری`).join(' + ');
}

// تعداد شیت ورق ۱×۲ متری مورد نیاز از وزن ورق
export function sheetSummary(sheets: PurchaseItem['sheets']): string {
  return sheets ? `${fa(sheets.count, 0)} شیت ${fa(MARKET_SHEET_WIDTH_M, 0)}×${fa(MARKET_SHEET_LENGTH_M, 0)} متر` : '';
}
export function marketSheetCount(weightKg: number, sheet: SheetStock): number {
  const kgPerSheet = MARKET_SHEET_AREA_M2 * (sheet.thicknessMm / 1000) * sheet.density;
  if (!Number.isFinite(kgPerSheet) || kgPerSheet <= 0 || !Number.isFinite(weightKg) || weightKg <= 0) return 0;
  return Math.ceil(weightKg / kgPerSheet - 1e-9);
}

function mergePieces(target: Piece[], added: Piece[] | undefined) {
  if (!added?.length) return;
  for (const piece of added) {
    if (!Number.isFinite(piece.length) || !Number.isFinite(piece.count) || piece.count <= 0) continue;
    const key = Math.round(piece.length * 10000) / 10000;
    const existing = target.find(item => Math.abs(item.length - key) < 1e-9);
    if (existing) existing.count += piece.count;
    else target.push({ length: key, count: piece.count });
  }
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
  // مسیر v38: فهرست خرید کامل و بخش‌بندی‌شدهٔ موتور (لوله/ورق/پیچ/پوشش/تجهیزات/مصالح) مستقیم استفاده می‌شود.
  if (quote.v38) {
    // شناسهٔ رسته برای QuotePanel از sec و در صورت نیاز از supplierCat می‌آید؛ group فقط عنوان نمایشی است.
    const SEC_CATEGORY: Record<string, string> = { skeleton: 'structure', cover: 'cover', cooling: 'cooling', fogger: 'mist', heating: 'heating', materials: 'construction' };
    const SUPPLIER_CATEGORY: Record<string, string> = {
      'لوله/ورق/پروفیل': 'structure', 'پیچ و اتصالات': 'structure',
      'پلاستیک/پلی‌کربنات/H': 'cover', 'فن/پد/پمپ/کوره': 'cooling',
      'بتن/بلوک/سیمان': 'construction',
    };
    const SEC_FLAG: Record<string, string> = { skeleton: 'skeleton', cover: 'cover', cooling: 'cooling', fogger: 'fogger', heating: 'heating', materials: 'materials' };
    const CATEGORY_FLAG: Record<string, string> = { structure: 'skeleton', cover: 'cover', cooling: 'cooling', mist: 'fogger', heating: 'heating', construction: 'materials' };
    const includeSections = (quote.v38.inputs?.includeSections ?? {}) as Record<string, boolean | undefined>;
    const items = new Map<string, PurchaseItem>();
    for (const row of quote.v38.buy) {
      const sec = String((row as { sec?: unknown }).sec ?? '');
      if (sec === 'install') continue;
      const section = SEC_CATEGORY[sec] ?? SUPPLIER_CATEGORY[String(row.supplierCat ?? '')] ?? 'other';
      const flag = SEC_FLAG[sec] ?? CATEGORY_FLAG[section];
      if (flag && includeSections[flag] === false) continue;
      const unit = String(row.unit ?? '');
      const qtyRaw = Number(row.qty ?? 0);
      if (!Number.isFinite(qtyRaw) || qtyRaw <= 0) continue;
      const title = String(row.title ?? '');
      const group = String(row.group ?? sec ?? 'سایر');
      const id = JSON.stringify([title, unit, section, group]);
      const use = `${group} · ${title}`;
      const existing = items.get(id);
      if (existing) {
        existing.qty += qtyRaw;
        if (!existing.uses.includes(use)) existing.uses.push(use);
        for (const detail of [String(row.spec ?? ''), String(row.note ?? '')]) {
          if (detail && !existing.sources.includes(detail)) existing.sources.push(detail);
        }
      } else {
        items.set(id, { id, title, unit, qty: qtyRaw, pieces: [], section, sectionTitle: group,
          uses: [use], sources: [String(row.spec ?? ''), String(row.note ?? '')].filter(Boolean) });
      }
    }
    for (const item of items.values()) item.qty = purchaseQuantity(item.qty, item.unit);
    return [...items.values()];
  }
  const items = new Map<string, PurchaseItem>();
  const sheets = new Map<string, SheetStock>();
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
        mergePieces(existing.pieces, material.pieces);
        if (material.padRollHeight) existing.padRollHeight = material.padRollHeight;
        if (!existing.uses.includes(use)) existing.uses.push(use);
        if (!existing.sources.includes(material.source)) existing.sources.push(material.source);
      } else {
        const pieces: Piece[] = [];
        mergePieces(pieces, material.pieces);
        if (material.sheet) sheets.set(id, material.sheet);
        items.set(id, { id, title, unit: material.unit, qty: material.qty, pieces, section,
          sectionTitle: priceSections.find(s => s.id === category)?.title ?? 'سایر اقلام',
          uses: [use], sources: [material.source],
          ...(material.padRollHeight ? { padRollHeight: material.padRollHeight } : {}) });
      }
    }
  }
  for (const item of items.values()) {
    item.qty = purchaseQuantity(item.qty, item.unit);
    const stock = sheets.get(item.id);
    if (!stock) continue;
    const count = marketSheetCount(item.qty, stock);
    if (count > 0) item.sheets = { count, thicknessMm: stock.thicknessMm };
  }
  return [...items.values()].sort((a, b) => {
    const rank = (section: string) => section === 'corridor' ? priceSections.length : priceSections.findIndex(s => s.id === section);
    return rank(a.section) - rank(b.section);
  });
}

export function purchaseCsv(items: PurchaseItem[], project: string, issues: string[], basis: PurchaseListBasis = 'legacy'): string {
  const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const rows: (string | number)[][] = [
    ['کیان کشت یاران توس — لیست خرید'], ['پروژه', project],
    ['وضعیت', issues.length ? 'پیش‌نویس — نیازمند بازبینی متره' : 'بر اساس متره فعلی'],
    ...issues.map(issue => ['نیازمند بازبینی', issue]),
    ['ردیف', 'بخش', 'شرح کالا', 'مقدار', 'واحد', 'تعداد و اندازه قطعه', 'تعداد شیت ۱×۲ متر', 'تعداد بلوک پد ۶۰ سانتی', 'محل مصرف'],
    ...items.map((item, index) => [index + 1, item.sectionTitle, item.title, item.qty, item.unit, pieceSummary(item.pieces), sheetSummary(item.sheets), padBlockSummary(item.padRollHeight, item.qty), item.uses.join('؛ ')]),
    ['توضیح', purchaseListNote(basis)],
  ];
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n');
}

export function purchaseText(items: PurchaseItem[], project: string, issues: string[], basis: PurchaseListBasis = 'legacy'): string {
  return ['کیان کشت یاران توس | لیست خرید', project,
    issues.length ? 'پیش‌نویس — نیازمند بازبینی متره' : 'بر اساس متره فعلی',
    ...issues.map(issue => `⚠ ${issue}`),
    ...items.map((item, index) => `${fa(index + 1)}. ${item.title} | ${fa(item.qty)} ${item.unit}${item.pieces.length ? ` | ${pieceSummary(item.pieces)}` : ''}${item.sheets ? ` | ${sheetSummary(item.sheets)}` : ''}${padBlockSummary(item.padRollHeight, item.qty) ? ` | ${padBlockSummary(item.padRollHeight, item.qty)}` : ''} | ${item.sectionTitle}\nمحل مصرف: ${item.uses.join('؛ ')}`),
    purchaseListNote(basis),
  ].join('\n');
}
