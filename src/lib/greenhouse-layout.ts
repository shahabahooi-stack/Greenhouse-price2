// Browser-safe geometry shared by metrage, drawings and official dimensions.
export const DEFAULT_GUTTER_SLOPE = 1;
export const DEFAULT_CORRIDOR_WIDTH = 5;
export const corridorDoubleWindow = (originalLength: number) => originalLength > 70;
export interface LayoutInputs { length: number; reverseCorridor?: boolean; corridorWidth?: number }
export const corridorAvailable = (length: number) => length > 40;
export const hasCorridor = (p: LayoutInputs) => corridorAvailable(p.length) && p.reverseCorridor === true;
export const corridorWidth = (p: LayoutInputs) => hasCorridor(p) ? Math.max(0, Number.isFinite(p.corridorWidth) ? p.corridorWidth ?? DEFAULT_CORRIDOR_WIDTH : DEFAULT_CORRIDOR_WIDTH) : 0;
export const totalLength = (p: LayoutInputs) => p.length + corridorWidth(p);
export function greenhouseSegments(p: LayoutInputs) {
  if (!hasCorridor(p)) return [{ start: 0, length: p.length }];
  return [{ start: 0, length: p.length / 2 }, { start: p.length / 2 + corridorWidth(p), length: p.length / 2 }];
}
export function gutterRuns(p: LayoutInputs) {
  return greenhouseSegments(p).map((segment, index) => {
    const end = segment.start + segment.length;
    return { ...segment, from: hasCorridor(p) && index === 1 ? end : segment.start, to: hasCorridor(p) && index === 1 ? segment.start : end };
  });
}