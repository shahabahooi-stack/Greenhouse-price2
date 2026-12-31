import type { Inputs } from "@/lib/metrage";
import type { ProjectLocation } from "@/lib/site-location";
import type { MetalType } from "@/lib/metal-material";
import type { Climate, Selection } from "@/lib/workbook-metrage";

/** مشخصاتی که همراه پیش‌فاکتور روی سرور ذخیره می‌شود. */
export type ProformaSpecs = {
  p: Inputs;
  selected: Selection;
  climate: Climate;
  /** ارتفاع پیشنهاد پدی که کاربر در متره اعمال کرده است؛ صفر یعنی انتخاب خودکار موتور. */
  appliedPadHeight: number;
  cropType: string;
  customCropType: string;
  metalType: MetalType;
  gutterSlope: number;
  projectLocation: ProjectLocation;
};

export type ProformaDescription = { source: string; value: string };

export type ProformaManualItem = {
  enabled: boolean;
  title: string;
  description: string;
  amountRial: number;
};

export type ProformaDraft = {
  id: string;
  number: string;
  customer: string;
  /** شماره موبایل کارفرما برای ورود او به نمای سه‌بعدی. */
  customerMobile: string;
  date: string;
  payment: string;
  conditions: string[];
  descriptions: Record<string, ProformaDescription>;
  specs: ProformaSpecs | null;
  /** عکس لحظه‌ای قیمت‌های ثبت‌شده هنگام ساخت پیش‌فاکتور تا تغییر بعدی قیمت شرکت روی آن اثر نگذارد. */
  prices: Record<string, number> | null;
  /** نمایش مهر واقعی روی صفحهٔ پیش‌فاکتور. */
  showStamp: boolean;
  /** نمایش امضا روی صفحهٔ پیش‌فاکتور. */
  showSignature: boolean;
  /** آیتم دستی اختیاری با مبلغ ورودی کاربر. */
  manualItem: ProformaManualItem;
  created_at?: string | undefined;
  updated_at?: string | undefined;
  user_id?: string | undefined;
};

function priceMap(raw: unknown): Record<string, number> | null {
  if (!raw || typeof raw !== "object") return null;
  const result: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "number" && Number.isFinite(value)) result[key] = value;
  }
  return Object.keys(result).length > 0 ? result : null;
}

function descriptionMap(raw: unknown): Record<string, ProformaDescription> {
  if (!raw || typeof raw !== "object") return {};
  const result: Record<string, ProformaDescription> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const entry = value as { source?: unknown; value?: unknown };
    result[key] = {
      source: typeof entry.source === "string" ? entry.source : "",
      value: typeof entry.value === "string" ? entry.value : "",
    };
  }
  return result;
}

function manualItemFromRaw(raw: unknown): ProformaManualItem {
  if (!raw || typeof raw !== "object") {
    return { enabled: false, title: "", description: "", amountRial: 0 };
  }
  const entry = raw as {
    enabled?: unknown;
    title?: unknown;
    description?: unknown;
    amount_rial?: unknown;
    amountRial?: unknown;
  };
  const amount =
    typeof entry.amount_rial === "number" && Number.isFinite(entry.amount_rial)
      ? entry.amount_rial
      : typeof entry.amountRial === "number" && Number.isFinite(entry.amountRial)
        ? entry.amountRial
        : 0;
  return {
    enabled: entry.enabled === true,
    title: typeof entry.title === "string" ? entry.title : "",
    description: typeof entry.description === "string" ? entry.description : "",
    amountRial: Math.max(0, Math.round(amount)),
  };
}

/** ردیف جدول `proforma_drafts` را به شکل امن به پیش‌فاکتور تبدیل می‌کند. */
export function draftFromRow(raw: Record<string, unknown>): ProformaDraft {
  return {
    id: typeof raw.id === "string" ? raw.id : "",
    number: typeof raw.number === "string" ? raw.number : "",
    customer: typeof raw.customer === "string" ? raw.customer : "",
    customerMobile:
      typeof raw.customer_mobile === "string"
        ? raw.customer_mobile
        : typeof raw.customerMobile === "string"
          ? raw.customerMobile
          : "",
    date: typeof raw.date === "string" ? raw.date : "",
    payment: typeof raw.payment === "string" ? raw.payment : "نقد",
    conditions: Array.isArray(raw.conditions)
      ? raw.conditions.filter((value): value is string => typeof value === "string")
      : [],
    descriptions: descriptionMap(raw.descriptions),
    specs: raw.specs && typeof raw.specs === "object" ? (raw.specs as ProformaSpecs) : null,
    prices: priceMap(raw.prices),
    showStamp: typeof raw.show_stamp === "boolean" ? raw.show_stamp : true,
    showSignature:
      typeof raw.show_signature === "boolean"
        ? raw.show_signature
        : typeof raw.show_stamp === "boolean"
          ? raw.show_stamp
          : true,
    manualItem: manualItemFromRaw(raw.manual_item),
    created_at: typeof raw.created_at === "string" ? raw.created_at : undefined,
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : undefined,
    user_id: typeof raw.user_id === "string" ? raw.user_id : undefined,
  };
}
