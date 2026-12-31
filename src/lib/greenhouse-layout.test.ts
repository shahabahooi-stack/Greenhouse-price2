import { describe, expect, it } from 'vitest';
import { corridorAvailable, corridorDoubleWindow, DEFAULT_GUTTER_SLOPE, greenhouseSegments, gutterRuns, totalLength } from './greenhouse-layout';
import { parseDimension } from './numeric-input';

describe('owner length and corridor rules', () => {
  it('defaults greenhouse and gutter slope to one percent', () => {
    expect(DEFAULT_GUTTER_SLOPE).toBe(1);
    expect(gutterRuns({ length: 50, reverseCorridor: true, corridorWidth: 4 }).map(run => run.length * DEFAULT_GUTTER_SLOPE / 100)).toEqual([0.23, 0.23]);
  });
  it('directs both 23 metre gutter runs toward corridor without crossing its four metre gap', () => {
    const runs = gutterRuns({ length: 50, reverseCorridor: true, corridorWidth: 4 });
    expect(runs).toEqual([{ start: 0, length: 23, from: 0, to: 23 }, { start: 27, length: 23, from: 50, to: 27 }]);
    runs.forEach(run => expect(Math.abs(run.to - run.from) * 0.3 / 100).toBeCloseTo(0.069, 12));
    expect(gutterRuns({ length: 50, reverseCorridor: false })).toEqual([{ start: 0, length: 50, from: 0, to: 50 }]);
  });
  it('accepts 40 metres and Persian/Arabic digits without clamping partial input', () => {
    expect(parseDimension('40', 5)).toBe(40);
    expect(parseDimension('۴۰', 5)).toBe(40);
    expect(parseDimension('٤٠', 5)).toBe(40);
    expect(parseDimension('4', 5)).toBeUndefined();
    expect(parseDimension('۵۰٫۵', 5)).toBe(50.5);
  });
  it('offers a corridor only above 45 metres (v38 rule)', () => {
    expect(corridorAvailable(45)).toBe(false);
    expect(corridorAvailable(45.1)).toBe(true);
    expect(totalLength({ length: 45, reverseCorridor: true, corridorWidth: 4 })).toBe(45);
  });
  it('floors each half of the total land length to a whole metre (v38 examples)', () => {
    const width5 = { length: 50, reverseCorridor: true, corridorWidth: 5 };
    expect(greenhouseSegments(width5)).toEqual([{ start: 0, length: 22 }, { start: 27, length: 22 }]);
    expect(totalLength(width5)).toBe(49);

    const p = { length: 50, reverseCorridor: true, corridorWidth: 4 };
    expect(greenhouseSegments(p)).toEqual([{ start: 0, length: 23 }, { start: 27, length: 23 }]);
    expect(totalLength(p)).toBe(50);
    expect(greenhouseSegments({ ...p, reverseCorridor: false })).toEqual([{ start: 0, length: 50 }]);
  });
  it('switches corridor roof windows to double-sided at exactly 50m', () => {
    expect(corridorDoubleWindow(49.99)).toBe(false);
    expect(corridorDoubleWindow(50)).toBe(true);
    expect(corridorDoubleWindow(50.01)).toBe(true);
  });
});
