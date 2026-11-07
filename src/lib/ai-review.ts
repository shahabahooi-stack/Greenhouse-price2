import { z } from 'zod';
import type { Inputs } from './metrage';
import type { QuoteResult } from './workbook-metrage';

export const reviewSchema = z.object({ snapshot: z.string().min(2).max(120000), notes: z.string().max(2000) });
export function reviewSnapshot(p: Inputs, prices: Record<string, number>, quote: QuoteResult) {
  return JSON.stringify({ specifications: p, metalType: quote.metalType, currency: 'تومان', profitPercent: prices['__profit'] ?? 0,
    enteredPrices: prices, area: quote.squareMetres, total: quote.total, unresolvedRules: quote.issues,
    groups: quote.groups.map(g => ({ name: g.title, amount: g.amount, ratePerSquareMetre: g.rate,
      materials: g.materials.map(m => ({ name: m.title, quantity: m.qty, unit: m.unit, rate: prices[m.priceKey] ?? null, amount: m.amount, source: m.source })) })) });
}