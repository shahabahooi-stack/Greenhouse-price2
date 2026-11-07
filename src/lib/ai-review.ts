import { z } from 'zod';
import type { Inputs } from './metrage';
import type { QuoteResult } from './workbook-metrage';
import { priceInputValue, toThousandToman } from './price-presentation';
import { dimensionSchema } from './dimension-validation';

export const reviewSchema = z.object({ snapshot: z.string().min(2).max(120000).refine(snapshot => {
  try { return z.object({ specifications: dimensionSchema }).safeParse(JSON.parse(snapshot)).success; }
  catch { return false; }
}, 'ابعاد گلخانه در درخواست بررسی معتبر نیستند.'), notes: z.string().max(2000) });
export function reviewSnapshot(p: Inputs, prices: Record<string, number>, quote: QuoteResult) {
  return JSON.stringify({ specifications: p, metalType: quote.metalType, currency: 'هزار تومان', profitPercent: prices['__profit'] ?? 0,
    enteredPrices: Object.fromEntries(Object.entries(prices).map(([key, value]) => [key, priceInputValue(key, value)])), nonCurrencyUnits: { profit: 'درصد', weightFactors: 'کیلو / متر' }, area: quote.squareMetres, total: toThousandToman(quote.total), unresolvedRules: quote.issues,
    groups: quote.groups.map(g => ({ name: g.title, amount: toThousandToman(g.amount), ratePerSquareMetre: toThousandToman(g.rate),
      materials: g.materials.map(m => ({ name: m.title, quantity: m.qty, unit: m.unit, rate: prices[m.priceKey] === undefined ? null : toThousandToman(prices[m.priceKey] ?? 0), amount: toThousandToman(m.amount), source: m.source })) })) });
}