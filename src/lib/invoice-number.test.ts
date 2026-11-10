import { describe, expect, it } from "vitest";
import { currentPersianYear, formatInvoiceNumber } from "./invoice-number";

describe("invoice numbering", () => {
  it("uses the Persian calendar year and updates at Nowruz", () => {
    expect(currentPersianYear(new Date("2026-03-20T12:00:00Z"))).toBe(1404);
    expect(currentPersianYear(new Date("2026-03-21T12:00:00Z"))).toBe(1405);
    expect(currentPersianYear(new Date("2027-03-21T12:00:00Z"))).toBe(1406);
  });

  it("formats the company prefix and zero-padded sequence", () => {
    expect(formatInvoiceNumber(1405, 1)).toBe("KKYT-1405-0001");
    expect(formatInvoiceNumber(1405, 27)).toBe("KKYT-1405-0027");
  });

  it("rejects invalid years and sequence numbers", () => {
    expect(() => formatInvoiceNumber(1405.5, 1)).toThrow(RangeError);
    expect(() => formatInvoiceNumber(1405, 0)).toThrow(RangeError);
  });
});
