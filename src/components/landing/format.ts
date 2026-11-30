/** Persian digits for display; numbers in code stay Latin. */

const whole = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });

export function fa(value: number): string {
  return Number.isFinite(value) ? whole.format(value) : "—";
}

export function fa1(value: number): string {
  return Number.isFinite(value) ? oneDecimal.format(value) : "—";
}
