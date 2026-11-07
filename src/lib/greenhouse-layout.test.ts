import { describe, expect, it } from 'vitest';
import { corridorAvailable, greenhouseSegments, totalLength } from './greenhouse-layout';
import { parseDimension } from './numeric-input';

describe('owner length and corridor rules', () => {
  it('accepts 40 metres and Persian/Arabic digits without clamping partial input', () => {
    expect(parseDimension('40', 5)).toBe(40);
    expect(parseDimension('۴۰', 5)).toBe(40);
    expect(parseDimension('٤٠', 5)).toBe(40);
    expect(parseDimension('4', 5)).toBeUndefined();
    expect(parseDimension('۵۰٫۵', 5)).toBe(50.5);
  });
  it('offers a corridor only above 40 metres', () => {
    expect(corridorAvailable(40)).toBe(false);
    expect(corridorAvailable(40.1)).toBe(true);
    expect(totalLength({ length: 40, reverseCorridor: true, corridorWidth: 4 })).toBe(40);
  });
  it('splits 50 metres into two 25 metre structures and adds corridor width only to the footprint', () => {
    const p = { length: 50, reverseCorridor: true, corridorWidth: 4 };
    expect(greenhouseSegments(p)).toEqual([{ start: 0, length: 25 }, { start: 29, length: 25 }]);
    expect(totalLength(p)).toBe(54);
    expect(greenhouseSegments({ ...p, reverseCorridor: false })).toEqual([{ start: 0, length: 50 }]);
  });
});