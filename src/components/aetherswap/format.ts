/** Number formatting helpers. Formatters are created once, not per render. */

const grouped = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const mid = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});
const precise = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

/** Token amounts: grouped above 1,000, four decimals for small balances. */
export function formatAmount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0.00";
  if (value >= 1000) return grouped.format(value);
  if (value >= 1) return mid.format(value);
  return precise.format(value);
}

/** USD values used in the metrics and the gas estimate. */
export function formatUsd(value: number): string {
  return `$${grouped.format(Number.isFinite(value) ? value : 0)}`;
}

/** Truncated wallet address, e.g. 0x7f3a…9c21. */
export function shortenAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;
}
