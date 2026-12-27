import type { ProformaSpecs } from "@/lib/proforma-drafts";

/** آخرین مشخصات ثبت‌شدهٔ صفحهٔ محاسبات که برای هر کاربر روی سرور نگه داشته می‌شود. */
export type CalculatorSpecsState = {
  specs: ProformaSpecs;
  skylightPattern: "all" | "alternate" | "custom";
  calculationShown: boolean;
};

/** ردیف جدول `calculator_specs` را به شکل امن به مشخصات محاسبه تبدیل می‌کند. */
export function calculatorSpecsFromRow(raw: Record<string, unknown>): CalculatorSpecsState | null {
  const specs = raw.specs;
  if (!specs || typeof specs !== "object" || Array.isArray(specs)) return null;
  const pattern = raw.skylight_pattern;
  return {
    specs: specs as ProformaSpecs,
    skylightPattern: pattern === "alternate" || pattern === "custom" ? pattern : "all",
    calculationShown: raw.calculation_shown === true,
  };
}
