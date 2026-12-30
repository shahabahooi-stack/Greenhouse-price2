import { describe, expect, it } from "vitest";
import { DAILY_QUOTES, dailyQuote } from "./daily-quote";

describe("dailyQuote", () => {
  it("returns a non-empty quote from the collection", () => {
    expect(DAILY_QUOTES.length).toBeGreaterThan(0);
    expect(dailyQuote(new Date())).toBeTruthy();
    expect(DAILY_QUOTES).toContain(dailyQuote(new Date()));
  });

  it("is stable within the same day and changes across days", () => {
    const morning = new Date("2026-12-30T06:00:00Z");
    const evening = new Date("2026-12-30T18:00:00Z");
    expect(dailyQuote(morning)).toBe(dailyQuote(evening));

    const seen = new Set<string>();
    for (let day = 1; day <= 14; day += 1) {
      seen.add(dailyQuote(new Date(`2026-12-${String(day).padStart(2, "0")}T08:00:00Z`)));
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});
