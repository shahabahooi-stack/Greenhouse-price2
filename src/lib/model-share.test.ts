import { describe, expect, it } from "vitest";
import { createModelShareUrl, parseModelShareSearch } from "./model-share";
import type { Inputs } from "./metrage";

const inputs: Inputs = {
  spans: 3,
  width: 9,
  length: 60,
  columnHeight: 4,
  structure: "spanish",
  covering: true,
  coveringMaterial: "plastic-roof-and-walls",
  plasticTube: true,
  skylight: true,
  skylightSpans: 2,
  skylightButterfly: false,
  reverseCorridor: true,
  corridorWidth: 5,
};

describe("3D model sharing link", () => {
  it("round-trips model dimensions and options through a standalone URL", () => {
    const url = new URL(createModelShareUrl("https://greenhouse.example", inputs, 1.5));
    const parsed = parseModelShareSearch(Object.fromEntries(url.searchParams));
    expect(url.pathname).toBe("/model");
    expect(parsed).toEqual({ valid: true, inputs, slope: 1.5 });
    expect(
      parseModelShareSearch({
        ...Object.fromEntries(url.searchParams),
        n: 3,
        w: 9,
        l: 60,
        h: 4,
        ks: 2,
        cw: 5,
        sl: 1.5,
      }),
    ).toEqual(parsed);
  });

  it("adds the proforma access token without changing model dimensions", () => {
    const url = new URL(
      createModelShareUrl("https://greenhouse.example", inputs, 1.5, "draft-token-123"),
    );
    expect(url.searchParams.get("tk")).toBe("draft-token-123");
    expect(parseModelShareSearch(Object.fromEntries(url.searchParams))).toEqual({
      valid: true,
      inputs,
      slope: 1.5,
    });
  });

  it("rejects missing, invalid and excessive model dimensions", () => {
    expect(parseModelShareSearch({})).toEqual({ valid: false });
    const url = new URL(createModelShareUrl("https://greenhouse.example", inputs));
    url.searchParams.set("n", "999999");
    expect(parseModelShareSearch(Object.fromEntries(url.searchParams))).toEqual({ valid: false });
    url.searchParams.set("n", "3");
    url.searchParams.set("sl", "NaN");
    expect(parseModelShareSearch(Object.fromEntries(url.searchParams))).toEqual({ valid: false });
  });
});
