import { describe, expect, it } from 'vitest';
import { connectorWeights, findConnector, connectorPriceFields, isPipeConnector } from './sheet-connectors';
import { calculateQuote, defaultSelection, defaultClimate } from './workbook-metrage';
import type { Inputs } from './metrage';

describe('owner connector blanks', () => {
  it('uses the corrected 22 by 3.5 cm blank', () => {
    expect(findConnector('بست لامپی 4به بادبند نما')?.blanks[0]).toMatchObject({ length: 22, width: 3.5, thickness: 2 });
    expect(connectorWeights('بست لامپی 4به بادبند نما', 10)[0]?.qty).toBeCloseTo(1.32979);
  });
  it('counts both pairs of 6-to-4 saddle blanks exactly once', () => {
    expect(connectorWeights('کرپی یاتاقانی 6به4 اتصال سر اندازها', 1)[0]?.qty).toBeCloseTo(0.393756);
    expect(findConnector('کرپی یاتاقانی 6به4')).toBeUndefined();
  });
  it('keeps mixed gutter sheet thicknesses separate', () => {
    const gutterRows = connectorWeights('تعداد ابتدای خط ناودان', 2);
    expect(gutterRows.map(row => row.thickness)).toEqual([2, 6]);
    expect(gutterRows[0]?.qty).toBeCloseTo(6.908, 6);
    expect(gutterRows[1]?.qty).toBeCloseTo(9.3258, 6);
  });
  it('retains two versus four column pipe-grip blanks', () => {
    expect(connectorWeights('تعداد بست سر ستون یک طرفه', 1)[0]?.qty).toBeCloseTo(2.4299);
    expect(connectorWeights('تعداد بست سر ستون دوطرفه', 1)[0]?.qty).toBeCloseTo(3.305489);
  });
  it('removes individual sheet part rates without hiding unrelated 5-to-3 clamps', () => {
    expect(connectorPriceFields([{ key: 'part', title: 'بست جارویی', unit: 'عدد' }, { key: 'other', title: 'بست لامپی 5به3', unit: 'عدد' }]).map(row => row.key)).toEqual(['__sheet_2mm', '__sheet_3mm', '__sheet_6mm', '__sheet_density', 'other']);
    expect(isPipeConnector(' یست پلاستیککش با مهره')).toBe(true);
  });
  it('prices 7cm pipe from its metre rate and the bolt separately, not from sheet', () => {
    const p: Inputs = { spans: 3, width: 9, length: 35, columnHeight: 4, structure: 'spanish', covering: false, plasticTube: false, skylight: false, skylightSpans: 3, skylightButterfly: false };
    // در v38 اتصالات ورقی داخل وزن اسکلت تجمیعی‌اند؛ جزئیات آن‌ها در نقشه برش ورق meta.sheetCut و فهرست خرید buy می‌آید.
    const quote = calculateQuote(p, { ...defaultSelection, cover: false }, defaultClimate, { __sheet_2mm: 5000 }, 0, 'factory');
    const rows = quote.groups.flatMap(group => group.materials);
    expect(rows.some(row => row.priceKey === '__connector_pipe42__factory')).toBe(false);
    expect(rows.some(row => row.priceKey === '__excel_A30')).toBe(false);
    const sheetCut = (quote.v38?.meta as { sheetCut?: { name: string; count: number }[] }).sheetCut ?? [];
    expect(sheetCut.length).toBeGreaterThan(0);
    expect(sheetCut.some(row => row.name.includes('بست'))).toBe(true);
    expect(quote.v38?.buy.some(b => String(b.title).includes('پیچ'))).toBe(true);
  });
});
