import { describe, expect, it } from "vitest";
import {
  estimateFreight,
  formatPersianDate,
  normalizeDateDigits,
  parsePersianDate,
  todayIsoDate,
} from "./erp-operations";

describe("ERP Jalali date fields", () => {
  it("converts Jalali dates to ISO dates and formats them back", () => {
    expect(parsePersianDate("۱۴۰۵/۰۱/۰۱")).toBe("2026-03-21");
    expect(formatPersianDate("2026-03-21")).toBe("1405/01/01");
  });

  it("normalizes Arabic/Persian digits and rejects invalid dates", () => {
    expect(normalizeDateDigits("۱۴۰۵/٠٨/۲۰")).toBe("1405/08/20");
    expect(parsePersianDate("۱۴۰۵/۱۳/۰۱")).toBeNull();
    expect(parsePersianDate("not-a-date")).toBeNull();
  });

  it("uses Tehran's Gregorian date for a date picker default", () => {
    expect(todayIsoDate(new Date("2026-03-20T22:00:00.000Z"))).toBe("2026-03-21");
  });
});

describe("BOM freight estimates", () => {
  it("separates known long/short weights and blocks incomplete vehicle counts", () => {
    const estimate = estimateFreight(
      [
        {
          id: "pipe",
          group: "اسکلت",
          title: "لوله گلخانه",
          quantity: 120,
          unit: "متر",
          source: "ورودی تأییدشده",
          kgPerUnit: 2.5,
          lengthMetres: 6,
          totalLengthMetres: 120,
        },
        {
          id: "sheet",
          group: "اسکلت",
          title: "ورق خام",
          quantity: 50,
          unit: "کیلو",
          source: "BOM",
          kgPerUnit: null,
          lengthMetres: null,
          totalLengthMetres: null,
        },
        {
          id: "bolt",
          group: "اسکلت",
          title: "پیچ",
          quantity: 30,
          unit: "عدد",
          source: "BOM",
          kgPerUnit: null,
          lengthMetres: null,
          totalLengthMetres: null,
        },
      ],
      250,
      200,
      12,
    );

    expect(estimate.totalKnownKg).toBe(350);
    expect(estimate.totalLinearMetres).toBe(120);
    expect(estimate.longestPieceMetres).toBe(6);
    expect(estimate.flatbedCount).toBe(2);
    expect(estimate.khavarCount).toBeNull();
    expect(estimate.unknownItems).toEqual(["پیچ"]);
  });

  it("flags a piece exceeding the selected bed length", () => {
    const estimate = estimateFreight(
      [
        {
          id: "long",
          group: "اسکلت",
          title: "پروفیل",
          quantity: 20,
          unit: "کیلو",
          source: "BOM",
          kgPerUnit: null,
          lengthMetres: 13.7,
          totalLengthMetres: 13.7,
        },
      ],
      1000,
      null,
      13.6,
    );
    expect(estimate.flatbedCount).toBe(1);
    expect(estimate.warnings.some((warning) => warning.includes("بلندتر"))).toBe(true);
  });
});
