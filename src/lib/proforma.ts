import type { Inputs } from './metrage';
import { area } from './metrage';
import type { QuoteResult } from './workbook-metrage';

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

export function quoteProformaAmounts(quote: QuoteResult) {
  const rows = quote.groups.map(group => ({ id: group.id, title: group.title, rate: Math.round(group.rate * 10), amount: Math.round(group.amount * 10), description: group.materials.map(m => `${m.title}: ${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(m.qty)} ${m.unit}`).join(' · ') }));
  return { squareMetres: quote.squareMetres, rows, unitTotal: rows.reduce((sum, row) => sum + row.rate, 0), total: rows.reduce((sum, row) => sum + row.amount, 0) };
}