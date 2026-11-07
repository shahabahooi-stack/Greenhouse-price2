export function normalizeNumber(value: string) {
  return value.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))).replace(/٫/g, '.');
}
export function parseDimension(value: string, min: number) {
  const normalized = normalizeNumber(value).trim();
  if (!/^\d+(\.\d*)?$/.test(normalized)) return undefined;
  const number = Number(normalized);
  return Number.isFinite(number) && number >= min ? number : undefined;
}