import { describe, expect, it } from "vitest";
import {
  addSentProforma,
  createSentProforma,
  parseSentProformas,
  updateSentProforma,
  type SentProformaDraft,
} from "./sent-proformas";

const draft: SentProformaDraft = {
  customer: "کارفرما",
  number: "KKYT-1405-0001",
  date: "۱۴۰۵/۰۸/۲۰",
  totalRial: 1250000000,
  squareMetres: 270,
  dimensions: { spans: 3, width: 9, length: 30, columnHeight: 4, structure: "spanish" },
};

describe("sent proformas", () => {
  it("creates and restores a sent invoice with its follow-up defaults", () => {
    const record = createSentProforma(draft, "invoice-1", "2026-11-10T00:00:00.000Z");
    expect(parseSentProformas(JSON.stringify([record]))).toEqual([record]);
    expect(record.actionStatus).toBe("pending");
    expect(record.followUpRequired).toBe(false);
  });

  it("rejects duplicate invoice numbers and updates follow-up fields", () => {
    const record = createSentProforma(draft, "invoice-1", "2026-11-10T00:00:00.000Z");
    expect(() => addSentProforma([record], { ...record, id: "invoice-2" })).toThrow(/قبلاً/);
    expect(
      updateSentProforma([record], record.id, {
        followUpRequired: true,
        followUpResult: "در انتظار پاسخ",
        actionStatus: "in_progress",
      })[0],
    ).toMatchObject({
      followUpRequired: true,
      followUpResult: "در انتظار پاسخ",
      actionStatus: "in_progress",
    });
  });

  it("reports invalid stored data instead of silently clearing the list", () => {
    expect(() => parseSentProformas("{")).toThrow();
    expect(() => parseSentProformas('[{"id":"invalid"}]')).toThrow(/ساختار معتبر/);
  });
});
