import { selectedPriceFields, platedTwoMmField, type PriceField } from './metal-material';
import { sheetPriceFields, sheetDensityKey } from './sheet-connectors';
import type { QuoteResult } from './workbook-metrage';

// Quote keys are authoritative: catalogue names only supply stable display labels.
export function quotePriceFields(quote: QuoteResult, catalogue: PriceField[]): PriceField[] {
  if (!quote.groups.length) return [];
  const materials = quote.groups.flatMap(group => group.materials);
  const metals = selectedPriceFields([], quote.metalFields, quote.metalType);
  const names = [...sheetPriceFields, platedTwoMmField, ...metals, ...catalogue];
  const fields: PriceField[] = materials.map(material => names.find(field => field.key === material.priceKey) ?? { key: material.priceKey, title: material.title, unit: material.unit });
  // Missing plated weight prevents a material row; keep its rate and factor editable.
  fields.push(...metals);
  if (materials.some(material => /^__sheet_[236]mm$/.test(material.priceKey) || material.priceKey.startsWith('__connector_pipe42')) || metals.some(field => field.key.startsWith('__connector_pipe42'))) {
    fields.push({ key: sheetDensityKey, title: 'چگالی محاسباتی فولاد', unit: 'کیلو / متر مکعب' });
  }
  return fields.filter((field, index) => fields.findIndex(other => other.key === field.key) === index);
}