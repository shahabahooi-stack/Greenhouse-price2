const ONES = ["", "یک", "دو", "سه", "چهار", "پنج", "شش", "هفت", "هشت", "نه"];

const TEENS = [
  "ده",
  "یازده",
  "دوازده",
  "سیزده",
  "چهارده",
  "پانزده",
  "شانزده",
  "هفده",
  "هجده",
  "نوزده",
];

const TENS = ["", "", "بیست", "سی", "چهل", "پنجاه", "شصت", "هفتاد", "هشتاد", "نود"];

const HUNDREDS = [
  "",
  "یکصد",
  "دویست",
  "سیصد",
  "چهارصد",
  "پانصد",
  "ششصد",
  "هفتصد",
  "هشتصد",
  "نهصد",
];

const SCALES = ["", "هزار", "میلیون", "میلیارد", "هزار میلیارد", "تریلیون"];

function threeDigits(value: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  if (hundreds > 0) parts.push(HUNDREDS[hundreds] ?? "");
  if (rest >= 10 && rest < 20) {
    parts.push(TEENS[rest - 10] ?? "");
  } else {
    const tens = Math.floor(rest / 10);
    const ones = rest % 10;
    if (tens > 0) parts.push(TENS[tens] ?? "");
    if (ones > 0) parts.push(ONES[ones] ?? "");
  }
  return parts.filter(Boolean).join(" و ");
}

/** مبلغ ریالی را به حروف فارسی می‌نویسد؛ برای سطر «مبلغ به حروف» فاکتور. */
export function amountInPersianWords(value: number, currency = "ریال"): string {
  if (!Number.isFinite(value)) return "";
  const amount = Math.round(Math.abs(value));
  if (amount === 0) return `صفر ${currency}`;
  const groups: number[] = [];
  let rest = amount;
  while (rest > 0) {
    groups.push(rest % 1000);
    rest = Math.floor(rest / 1000);
  }
  const words: string[] = [];
  for (let index = groups.length - 1; index >= 0; index -= 1) {
    const group = groups[index] ?? 0;
    if (group === 0) continue;
    const scale = SCALES[index] ?? "";
    words.push(`${threeDigits(group)}${scale ? ` ${scale}` : ""}`);
  }
  return `${value < 0 ? "منفی " : ""}${words.join(" و ")} ${currency}`;
}
