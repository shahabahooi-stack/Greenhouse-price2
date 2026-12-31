// Browser-safe geometry shared by metrage, drawings and official dimensions.
export const DEFAULT_GUTTER_SLOPE = 1;
export const DEFAULT_CORRIDOR_WIDTH = 5;
export const corridorDoubleWindow = (originalLength: number) => originalLength >= 50;
export interface LayoutInputs { length: number; reverseCorridor?: boolean; corridorWidth?: number }
// قاعدهٔ v38: کوریدور معکوس فقط برای طول ورودی بالای ۴۵ متر.
export const corridorAvailable = (length: number) => length > 45;
export const hasCorridor = (p: LayoutInputs) => corridorAvailable(p.length) && p.reverseCorridor === true;
export const corridorWidth = (p: LayoutInputs) => hasCorridor(p) ? Math.max(0, Number.isFinite(p.corridorWidth) ? p.corridorWidth ?? DEFAULT_CORRIDOR_WIDTH : DEFAULT_CORRIDOR_WIDTH) : 0;
const corridorHalfLength = (p: LayoutInputs) => Math.max(0, Math.floor((p.length - corridorWidth(p)) / 2));
export const totalLength = (p: LayoutInputs) => hasCorridor(p) ? 2 * corridorHalfLength(p) + corridorWidth(p) : p.length;
export function greenhouseSegments(p: LayoutInputs) {
  if (!hasCorridor(p)) return [{ start: 0, length: p.length }];
  const width = corridorWidth(p);
  const half = corridorHalfLength(p);
  return [{ start: 0, length: half }, { start: half + width, length: half }];
}
export function gutterRuns(p: LayoutInputs) {
  return greenhouseSegments(p).map((segment, index) => {
    const end = segment.start + segment.length;
    return { ...segment, from: hasCorridor(p) && index === 1 ? end : segment.start, to: hasCorridor(p) && index === 1 ? segment.start : end };
  });
}
