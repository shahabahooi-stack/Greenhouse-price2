const persianDateFormat = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
  timeZone: "UTC",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

export const LOGISTICS_BOM_STORAGE_KEY = "erp-logistics-bom-v1";

const digitMap: Record<string, string> = {
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
};

export function normalizeDateDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => digitMap[digit] ?? digit).trim();
}

/** مقدار پولیِ ذخیره‌شده در حالت ورودی را با ویرگولِ سه‌رقمی نمایش می‌دهد. */
export function formatThousandsInput(value: string) {
  const digits = normalizeDateDigits(String(value)).replace(/[^\d]/g, "");
  if (!digits) return "";
  const withoutLeadingZeros = digits.replace(/^0+(?=\d)/, "");
  return new Intl.NumberFormat("en-US").format(Number(withoutLeadingZeros));
}

/** مقدارِ نمایش‌داده‌شده در ورودی پولی را به رقم خام برمی‌گرداند. */
export function parseAmountInput(value: string) {
  const digits = normalizeDateDigits(String(value)).replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function persianParts(date: Date) {
  const parts = persianDateFormat.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day") };
}

export function formatPersianDate(isoDate: string) {
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (!Number.isFinite(date.getTime())) return "";
  const { year, month, day } = persianParts(date);
  return `${year}/${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;
}

const parsedDateCache = new Map<string, string | null>();

export function parsePersianDate(value: string): string | null {
  const normalized = normalizeDateDigits(value);
  const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(normalized);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1200 || year > 1600 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const cacheKey = `${year}/${month}/${day}`;
  if (parsedDateCache.has(cacheKey)) return parsedDateCache.get(cacheKey) ?? null;

  const start = Date.UTC(year + 621, 2, 18);
  const end = Date.UTC(year + 623, 3, 5);
  for (let timestamp = start; timestamp <= end; timestamp += 86_400_000) {
    const date = new Date(timestamp);
    const parts = persianParts(date);
    if (parts.year === year && parts.month === month && parts.day === day) {
      const iso = date.toISOString().slice(0, 10);
      parsedDateCache.set(cacheKey, iso);
      return iso;
    }
  }
  parsedDateCache.set(cacheKey, null);
  return null;
}

export function todayPersianDate(now = new Date()) {
  const parts = persianParts(now);
  return `${parts.year}/${String(parts.month).padStart(2, "0")}/${String(parts.day).padStart(2, "0")}`;
}

export function todayIsoDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export interface LogisticsBomLine {
  id: string;
  group: string;
  title: string;
  quantity: number;
  unit: string;
  source: string;
  kgPerUnit: number | null;
  lengthMetres: number | null;
  totalLengthMetres: number | null;
}

export interface FreightEstimate {
  totalKnownKg: number;
  longGoodsKnownKg: number;
  smallGoodsKnownKg: number;
  totalLinearMetres: number;
  longestPieceMetres: number;
  unknownItems: string[];
  flatbedCount: number | null;
  khavarCount: number | null;
  warnings: string[];
}

export function estimateFreight(
  lines: readonly LogisticsBomLine[],
  flatbedPayloadKg: number | null,
  khavarPayloadKg: number | null,
  flatbedLengthM: 12 | 13.6,
): FreightEstimate {
  const unknownItems: string[] = [];
  const warnings: string[] = [];
  let longGoodsKnownKg = 0;
  let smallGoodsKnownKg = 0;
  let totalLinearMetres = 0;
  let longestPieceMetres = 0;
  let hasUnknownLongWeight = false;
  let hasUnknownSmallWeight = false;

  for (const line of lines) {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) continue;
    const isLong = line.unit === "متر" || /لوله|پروفیل/.test(line.title);
    const knownKg =
      line.unit === "کیلو"
        ? line.quantity
        : line.kgPerUnit !== null && Number.isFinite(line.kgPerUnit) && line.kgPerUnit > 0
          ? line.quantity * line.kgPerUnit
          : null;

    if (isLong) {
      if (line.lengthMetres !== null && line.lengthMetres > 0) {
        longestPieceMetres = Math.max(longestPieceMetres, line.lengthMetres);
        if (line.lengthMetres > flatbedLengthM) {
          warnings.push(
            `قطعهٔ «${line.title}» با طول ${line.lengthMetres} متر از کفی انتخاب‌شده بلندتر است؛ بارگیری نیازمند بررسی است.`,
          );
        }
      }
      if (line.totalLengthMetres !== null && line.totalLengthMetres > 0) {
        totalLinearMetres += line.totalLengthMetres;
      } else if (line.unit === "متر") {
        totalLinearMetres += line.quantity;
      }
      if (knownKg === null) {
        hasUnknownLongWeight = true;
        unknownItems.push(line.title);
      } else {
        longGoodsKnownKg += knownKg;
      }
    } else if (knownKg === null) {
      hasUnknownSmallWeight = true;
      unknownItems.push(line.title);
    } else {
      smallGoodsKnownKg += knownKg;
    }
  }

  const capacityCount = (weight: number, capacity: number | null, hasUnknown: boolean) => {
    if (weight <= 0 && !hasUnknown) return 0;
    if (capacity === null || !Number.isFinite(capacity) || capacity <= 0 || hasUnknown) return null;
    return Math.ceil(weight / capacity);
  };
  const flatbedCount = capacityCount(longGoodsKnownKg, flatbedPayloadKg, hasUnknownLongWeight);
  const khavarCount = capacityCount(smallGoodsKnownKg, khavarPayloadKg, hasUnknownSmallWeight);

  if (unknownItems.length) {
    warnings.push(
      "وزن بعضی اقلام در متره مشخص نیست؛ برای برآورد کامل، وزن واحد آن‌ها را وارد کنید.",
    );
  }
  if (flatbedCount === null && (longGoodsKnownKg > 0 || hasUnknownLongWeight)) {
    warnings.push("ظرفیت بار مجاز کفی را وارد کنید تا تعداد ناوگان بر اساس وزن تخمین زده شود.");
  }
  if (khavarCount === null && (smallGoodsKnownKg > 0 || hasUnknownSmallWeight)) {
    warnings.push("ظرفیت بار مجاز خاور را وارد کنید تا تعداد ناوگان بر اساس وزن تخمین زده شود.");
  }

  return {
    totalKnownKg: longGoodsKnownKg + smallGoodsKnownKg,
    longGoodsKnownKg,
    smallGoodsKnownKg,
    totalLinearMetres,
    longestPieceMetres,
    unknownItems: [...new Set(unknownItems)],
    flatbedCount,
    khavarCount,
    warnings: [...new Set(warnings)],
  };
}
