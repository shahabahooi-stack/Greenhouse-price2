import { describe, expect, it } from 'vitest';
import { landedUnitCost, rankQuotes, validateSupplier, daysLeft } from './supplier-quotes';

const q = (id: string, price: number, ship: number, valid: string, unit = 'کیلوگرم') =>
  ({ id, unit, unit_price_toman: price, shipping_per_unit_toman: ship, valid_until: valid });

describe('supplier quotes', () => {
  it('landed cost adds delivery per unit', () => {
    expect(landedUnitCost(q('a', 52000, 1500, '2026-12-01'))).toBe(53500);
  });
  it('best quote is the cheapest valid one including delivery', () => {
    const { best } = rankQuotes([q('a', 50000, 5000, '2026-12-01'), q('b', 52000, 1000, '2026-12-01')], 'کیلوگرم', '2026-11-13');
    expect(best?.id).toBe('b');
  });
  it('expired quotes never win even if cheaper', () => {
    const { best } = rankQuotes([q('old', 40000, 0, '2026-11-12'), q('new', 52000, 0, '2026-11-20')], 'کیلوگرم', '2026-11-13');
    expect(best?.id).toBe('new');
  });
  it('quotes in a different unit never win', () => {
    const { best } = rankQuotes([q('m', 100, 0, '2026-12-01', 'متر'), q('kg', 52000, 0, '2026-12-01')], 'کیلوگرم', '2026-11-13');
    expect(best?.id).toBe('kg');
  });
  it('validates Iranian mobile, sheba and card', () => {
    const e = validateSupplier({ name: 'x', mobile: '0915123', sheba: '12', card_number: '6037', national_id: '' });
    expect(Object.keys(e).sort()).toEqual(['card_number', 'mobile', 'sheba']);
    expect(validateSupplier({ name: 'x', mobile: '۰۹۱۵۱۲۳۴۵۶۷', sheba: '', card_number: '', national_id: '' })).toEqual({});
  });
  it('days left', () => { expect(daysLeft('2026-11-20', '2026-11-13')).toBe(7); });
});
