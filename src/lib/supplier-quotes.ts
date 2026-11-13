import { priceSections } from './price-catalogue';

/** Supplier categories mirror purchase-list sections so suppliers filter by BOM item. */
export const supplierCategories = priceSections
  .filter(s => s.id !== 'services')
  .map(s => ({ id: s.id, title: s.title }));

export const paymentTerms = {
  cash: 'نقدی',
  cheque_30: 'چک ۳۰ روزه',
  cheque_60: 'چک ۶۰ روزه',
  cheque_90: 'چک ۹۰ روزه',
  credit: 'اعتباری / حساب باز',
  mixed: 'ترکیبی',
} as const;

export interface QuoteLike {
  id: string;
  unit: string;
  unit_price_toman: number | string;
  shipping_per_unit_toman: number | string;
  valid_until: string; // ISO yyyy-mm-dd
}

/** Landed cost per unit (price + delivery), in toman. Units never convert here. */
export function landedUnitCost(q: Pick<QuoteLike, 'unit_price_toman' | 'shipping_per_unit_toman'>): number {
  return Number(q.unit_price_toman) + Number(q.shipping_per_unit_toman || 0);
}

export function isQuoteValid(q: Pick<QuoteLike, 'valid_until'>, todayIso: string): boolean {
  return q.valid_until >= todayIso;
}

export function daysLeft(validUntil: string, todayIso: string): number {
  return Math.round((Date.parse(`${validUntil}T00:00:00Z`) - Date.parse(`${todayIso}T00:00:00Z`)) / 86_400_000);
}

/**
 * Sort quotes for one BOM item: valid quotes in the item's exact unit first by landed cost,
 * then expired or unit-mismatched quotes. Best = cheapest valid quote with matching unit.
 */
export function rankQuotes<T extends QuoteLike>(quotes: T[], unit: string, todayIso: string) {
  const usable = (q: T) => q.unit === unit && isQuoteValid(q, todayIso);
  const sorted = [...quotes].sort((a, b) => {
    const ua = usable(a) ? 0 : 1, ub = usable(b) ? 0 : 1;
    return ua - ub || landedUnitCost(a) - landedUnitCost(b);
  });
  const best = sorted.find(usable) ?? null;
  return { sorted, best, usable };
}

export function todayIso(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(now);
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const digits = (v: string) => v.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
export const onlyDigits = (v: string) => digits(v).replace(/\D/g, '');

export function validateSupplier(s: { name: string; mobile: string; sheba: string; card_number: string; national_id: string }) {
  const errors: Record<string, string> = {};
  if (!s.name.trim()) errors['name'] = 'نام تأمین‌کننده الزامی است.';
  if (s.mobile && !/^09\d{9}$/.test(onlyDigits(s.mobile))) errors['mobile'] = 'موبایل باید ۱۱ رقم و با ۰۹ شروع شود.';
  if (s.sheba && !/^\d{24}$/.test(onlyDigits(s.sheba))) errors['sheba'] = 'شبا باید ۲۴ رقم پس از IR باشد.';
  if (s.card_number && !/^\d{16}$/.test(onlyDigits(s.card_number))) errors['card_number'] = 'شماره کارت باید ۱۶ رقم باشد.';
  if (s.national_id && !/^(\d{10}|\d{11})$/.test(onlyDigits(s.national_id))) errors['national_id'] = 'کد ملی ۱۰ رقم یا شناسه ملی ۱۱ رقم است.';
  return errors;
}

export const formatCard = (v: string) => onlyDigits(v).replace(/(\d{4})(?=\d)/g, '$1-');
