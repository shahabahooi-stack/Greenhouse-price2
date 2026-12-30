import { describe, it, expect } from "vitest";
import { computeBOM } from "./metrage";
const base = { spans: 3, width: 9 as const, length: 30, columnHeight: 4, structure: "spanish" as const, covering: false, plasticTube: false, skylight: false, skylightSpans: 1, skylightButterfly: true };
describe("metrage", () => {
  it("spanish columns: side every 2.5m, middle every 5m", () => {
    const plates = computeBOM(base).find((i) => i.id === "plates")!;
    // side 13*2=26, middle 2*7=14 → 40 columns, 80 plates
    expect(plates.qty).toBe(80);
  });
  it("gutters: (spans+1) rows of 5.1m pieces", () => {
    const g = computeBOM(base).find((i) => i.id === "gutter")!;
    expect(g.unit).toBe('کیلو');
    expect(g.qty).toBeCloseTo(960.8, 6);
    expect(g.pieces).toEqual([{ length: 4 * 6 * 5.1, count: 2 }]);
  });
  it("keeps the plastic-tightening pipe in the metrage regardless of the legacy toggle", () => {
    expect(computeBOM({ ...base, covering: true, plasticTube: false }).some(item => item.id === "tube")).toBe(true);
  });
});
