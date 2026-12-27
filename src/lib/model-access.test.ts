import { describe, expect, it } from "vitest";
import { normalizeMobile } from "./model-access";

describe("normalizeMobile", () => {
  it("accepts Persian digits and common mobile formats", () => {
    expect(normalizeMobile("۰۹۱۵۱۲۳۴۵۶۷")).toBe("09151234567");
    expect(normalizeMobile("+98 915 123 4567")).toBe("09151234567");
    expect(normalizeMobile("00989151234567")).toBe("09151234567");
    expect(normalizeMobile("915-123-4567")).toBe("09151234567");
  });

  it("rejects incomplete or non-mobile numbers", () => {
    expect(normalizeMobile("0915123")).toBe("");
    expect(normalizeMobile("02188776655")).toBe("");
    expect(normalizeMobile("")).toBe("");
  });
});
