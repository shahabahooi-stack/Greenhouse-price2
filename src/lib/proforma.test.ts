import { describe, expect, it } from 'vitest';
import { proformaAmounts } from './proforma';
import type { Inputs } from './metrage';

const inputs: Inputs = { spans: 3, width: 9, length: 30, columnHeight: 4, structure: 'spanish', covering: true, plasticTube: true, skylight: false, skylightSpans: 1, skylightButterfly: true };
describe('company proforma', () => {
  it('uses the entered dimensions for square-metre amounts', () => {
    const result = proformaAmounts(inputs, { __invoice_structure: 200, __invoice_fan: 50 }, 0);
    expect(result.squareMetres).toBe(810);
    expect(result.rows[0]?.amount).toBe(1620000);
    expect(result.total).toBe(2025000);
    expect(proformaAmounts({ ...inputs, length: 60 }, { __invoice_structure: 200 }, 0).total).toBe(3240000);
  });
  it('converts admin toman rates to the official rial unit', () => {
    const result = proformaAmounts(inputs, { __invoice_fan: 1250 }, 0);
    expect(result.rows.find(row => row.id === 'fan')?.rate).toBe(12500);
  });
  it('uses calculator amount only when an explicit structure rate is absent', () => {
    expect(proformaAmounts(inputs, {}, 81000).rows[0]?.rate).toBe(1000);
    expect(proformaAmounts(inputs, { __invoice_structure: 0 }, 81000).rows[0]?.rate).toBe(0);
  });
});