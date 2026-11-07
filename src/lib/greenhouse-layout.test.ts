import { describe, expect, it } from 'vitest';
import { corridorAvailable, DEFAULT_GUTTER_SLOPE, greenhouseSegments, gutterRuns, totalLength } from './greenhouse-layout';
import { parseDimension } from './numeric-input';

describe('owner length and corridor rules', () => {
  it('defaults greenhouse and gutter slope to one percent', () => {
    expect(DEFAULT_GUTTER_SLOPE).toBe(1);
    expect(gutterRuns({ length: 50, reverseCorridor: true, corridorWidth: 4 }).map(run => run.length * DEFAULT_GUTTER_SLOPE / 100)).toEqual([0.25, 0.25]);
  });
  it('directs both 25 metre gutter runs toward corridor without crossing its four metre gap', () => {
    const runs = gutterRuns({ length: 50, reverseCorridor: true, corridorWidth: 4 });
    expect(runs).toEqual([{ start: 0, length: 25, from: 0, to: 25 }, { start: 29, length: 25, from: 54, to: 29 }]);
    expect(runs.map(run => Math.abs(run.to - run.from) * 0.3 / 100)).toEqual([0.075, 0.075]);
    expect(gutterRuns({ length: 50, reverseCorridor: false })).toEqual([{ start: 0, length: 50, from: 0, to: 50 }]);
  });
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