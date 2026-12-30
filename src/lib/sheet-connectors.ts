import type { PriceField } from './metal-material';

export type SheetThickness = 2 | 3 | 6;
export interface Blank { length: number; width: number; count: number; thickness: SheetThickness; cell: string }
const blank = (length: number, width: number, thickness: SheetThickness, cell: string, count = 1): Blank => ({ length, width, thickness, cell, count });
export const sheetRateKey = (thickness: SheetThickness) => `__sheet_${thickness}mm`;
export const sheetDensityKey = '__sheet_density';
export const defaultSheetDensity = 7850;
export const sheetPriceFields: PriceField[] = [2, 3, 6].map(thickness => ({ key: `__sheet_${thickness}mm`, title: `ورق گالوانیزه ${thickness} میل اتصالات`, unit: 'کیلو' }));
export const connectorBlanks: { title: string; blanks: Blank[] }[] = [
  { title: 'کرپی یاتاقانی 6به4 اتصال سر اندازها', blanks: [blank(23, 3, 2, 'M5', 2), blank(15, 3, 2, 'M6', 2)] },
  { title: 'کرپی یاتاقانی 6به3 اتصال سر اندازها', blanks: [blank(23, 3, 2, 'M7', 2), blank(14, 3, 2, 'M8', 2)] },
  { title: 'بست لامپی 6به3', blanks: [blank(28, 3.5, 2, 'M9')] },
  { title: 'بست لامپی 4به3', blanks: [blank(22, 3.5, 2, 'M10')] },
  { title: 'بست لامپی 4به بادبند نما', blanks: [blank(22, 3.5, 2, 'M11؛ اصلاح شهاب')] },
  { title: 'بستU 70*70', blanks: [blank(31.5, 3, 2, 'M12')] },
  { title: 'بستU 80*80', blanks: [blank(32.5, 3.5, 2, 'M13')] },
  { title: 'بست دوطرفه بازویی80', blanks: [blank(29.5, 3, 2, 'M14', 2)] },
  { title: 'بست یک طرفه بازویی80', blanks: [blank(35, 3, 2, 'M15')] },
  { title: 'بست یک طرفه بازویی70', blanks: [blank(31, 3, 2, 'M16')] },
  { title: 'واشر اسکوار', blanks: [blank(5, 4, 2, 'M17')] },
  { title: 'تعداد فلنچ سفت کن پلاستیک', blanks: [blank(10, 10, 6, 'H7')] },
  { title: 'تعداد ابتدای خط ناودان', blanks: [blank(50, 40, 2, 'H8'), blank(30, 30, 6, 'H9')] },
  { title: 'تعداد انتهای خط ناودان', blanks: [blank(50, 40, 2, 'H10'), blank(30, 30, 6, 'H11')] },
  { title: 'تعداد بست سر ستون یک طرفه', blanks: [blank(20, 15, 3, 'H12', 2), blank(13, 13, 3, 'H13', 2)] },
  { title: 'تعداد بست سر ستون دوطرفه', blanks: [blank(20, 15, 3, 'H14', 2), blank(13, 13, 3, 'H15', 4)] },
  { title: 'بست شش دوسوراخ با پلاک پنجره', blanks: [blank(20, 20, 3, 'H16')] },
  { title: 'بست جارویی', blanks: [blank(25, 13, 3, 'H17')] },
];
const normalize = (title: string) => title.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/\s+/g, '').trim();
export const findConnector = (title: string) => connectorBlanks.find(part => normalize(part.title) === normalize(title));
export const isPipeConnector = (title: string) => ['یست پلاستیککش با مهره', 'بست پلاستیککش با مهره'].some(name => normalize(name) === normalize(title));
export const blankWeight = (part: Blank, density = defaultSheetDensity) => part.length / 100 * part.width / 100 * part.thickness / 1000 * part.count * density;
export function connectorWeights(title: string, quantity: number, density = defaultSheetDensity) {
  const part = findConnector(title);
  if (!part) return [];
  return ([2, 3, 6] as const).flatMap(thickness => {
    const blanks = part.blanks.filter(item => item.thickness === thickness);
    return blanks.length ? [{ thickness, qty: quantity * blanks.reduce((sum, item) => sum + blankWeight(item, density), 0) * 1.1, source: blanks.map(item => `${item.count} × ${item.length} × ${item.width} سانتی‌متر (${item.cell})`).join(' + ') }] : [];
  });
}
export function connectorPriceFields(fields: PriceField[]) {
  return [...sheetPriceFields, { key: sheetDensityKey, title: 'چگالی محاسباتی فولاد', unit: 'کیلو / متر مکعب' }, ...fields.filter(field => !findConnector(field.title) && !isPipeConnector(field.title))];
}