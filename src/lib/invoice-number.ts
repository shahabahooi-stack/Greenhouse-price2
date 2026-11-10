export function currentPersianYear(date = new Date()): number {
  const year = Number(
    new Intl.DateTimeFormat("en-US-u-ca-persian", { year: "numeric" })
      .formatToParts(date)
      .find((part) => part.type === "year")?.value,
  );
  if (!Number.isInteger(year)) throw new Error("Unable to determine the Persian calendar year.");
  return year;
}

export function formatInvoiceNumber(year: number, sequence: number): string {
  if (!Number.isInteger(year) || !Number.isSafeInteger(sequence) || year < 1 || sequence < 1) {
    throw new RangeError("Invoice year and sequence must be positive integers.");
  }
  return `KKYT-${year}-${String(sequence).padStart(4, "0")}`;
}
