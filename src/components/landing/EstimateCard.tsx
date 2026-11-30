import { useId, useState } from "react";
import { ArrowLeft, Calculator } from "lucide-react";
import { fa, fa1 } from "./format";

const WIDTHS = ["8", "9", "9.6"] as const;

/** Accept Persian/Arabic digits and one decimal point while typing. */
export function normalizeNumber(input: string): string {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  return input
    .replace(/[۰-۹]/g, (digit) => String(persian.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(arabic.indexOf(digit)))
    .replace(/[^\d.]/g, "")
    .slice(0, 8);
}

/**
 * Quick structural-area estimate. This is geometry only (spans × width ×
 * length); pricing stays inside the portal where every rate is recorded.
 */
export function EstimateCard() {
  const spansId = useId();
  const lengthId = useId();
  const [spans, setSpans] = useState("3");
  const [width, setWidth] = useState<string>("9");
  const [length, setLength] = useState("30");

  const spansValue = Number.parseInt(spans, 10);
  const lengthValue = Number.parseFloat(length);
  const widthValue = Number.parseFloat(width);

  const spansValid = Number.isFinite(spansValue) && spansValue >= 1 && spansValue <= 30;
  const lengthValid = Number.isFinite(lengthValue) && lengthValue >= 5 && lengthValue <= 200;
  const valid = spansValid && lengthValid;

  const area = valid ? spansValue * widthValue * lengthValue : Number.NaN;
  const totalWidth = valid ? spansValue * widthValue : Number.NaN;

  return (
    <div
      id="estimate"
      className="kk-panel kk-hairline mx-auto mt-10 w-full max-w-[560px] scroll-mt-28 rounded-[26px] p-4 sm:p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Calculator className="size-4 text-[#6ee7b7]" aria-hidden="true" />
          برآورد سریع مساحت
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10b981]/25 bg-[#10b981]/10 px-2 py-1 text-[10px] font-semibold text-[#6ee7b7]">
          <span className="kk-anim-live size-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
          محاسبهٔ زنده
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={spansId} className="mb-1.5 block text-[11px] text-[#8fa096]">
            تعداد دهانه
          </label>
          <input
            id={spansId}
            value={spans}
            onChange={(event) => setSpans(normalizeNumber(event.target.value))}
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!spansValid}
            aria-describedby={!spansValid ? `${spansId}-error` : undefined}
            className="kk-inset kk-num h-11 w-full rounded-xl px-3 text-sm font-semibold text-white outline-none transition-colors focus-visible:border-[#34d399] focus-visible:ring-2 focus-visible:ring-[#10b981]/40"
          />
          {!spansValid ? (
            <p id={`${spansId}-error`} className="mt-1 text-[10px] text-[#fca5a5]">
              بین ۱ تا ۳۰
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="estimate-width" className="mb-1.5 block text-[11px] text-[#8fa096]">
            عرض هر دهانه
          </label>
          <div className="kk-inset relative flex h-11 items-center rounded-xl px-3 focus-within:ring-2 focus-within:ring-[#10b981]/40">
            <span className="pointer-events-none text-sm font-semibold text-white">
              {width} <span className="text-[11px] font-normal text-[#8fa096]">متر</span>
            </span>
            <select
              id="estimate-width"
              aria-label="عرض هر دهانه به متر"
              value={width}
              onChange={(event) => setWidth(event.target.value)}
              className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
            >
              {WIDTHS.map((option) => (
                <option key={option} value={option}>
                  {option} متر
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor={lengthId} className="mb-1.5 block text-[11px] text-[#8fa096]">
            طول سازه (متر)
          </label>
          <input
            id={lengthId}
            value={length}
            onChange={(event) => setLength(normalizeNumber(event.target.value))}
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={!lengthValid}
            aria-describedby={!lengthValid ? `${lengthId}-error` : undefined}
            className="kk-inset kk-num h-11 w-full rounded-xl px-3 text-sm font-semibold text-white outline-none transition-colors focus-visible:border-[#34d399] focus-visible:ring-2 focus-visible:ring-[#10b981]/40"
          />
          {!lengthValid ? (
            <p id={`${lengthId}-error`} className="mt-1 text-[10px] text-[#fca5a5]">
              بین ۵ تا ۲۰۰
            </p>
          ) : null}
        </div>
      </div>

      <div className="kk-inset mt-4 rounded-2xl p-4">
        <p className="text-[11px] text-[#8fa096]">مساحت تقریبی سازه</p>
        <p aria-live="polite" className="mt-2 flex items-baseline gap-2">
          <span className="font-mono text-3xl font-semibold tabular-nums text-white sm:text-4xl">
            {valid ? fa1(area) : "—"}
          </span>
          <span className="text-xs text-[#8fa096]">متر مربع</span>
        </p>
        <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#a7b3ab]">
          {valid
            ? `عرض کل ${fa1(totalWidth)} متر · طول ${fa1(lengthValue)} متر`
            : "برای دیدن مساحت، ابعاد را کامل کنید."}
        </p>
      </div>

      <a
        href="/login"
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#10b981] via-[#0f9f74] to-[#e8b34b] px-5 py-3.5 text-sm font-bold text-[#04120c] shadow-[0_12px_40px_-14px_rgba(16,185,129,0.9)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a14]"
      >
        ورود و برآورد دقیق قیمت
        <ArrowLeft className="size-4" aria-hidden="true" />
      </a>

      <p className="mt-3 text-center text-[10px] leading-relaxed text-[#7f8d85]">
        این ابزار فقط مساحت سازه را حساب می‌کند (بدون کوریدور). مترهٔ اقلام و قیمت روز داخل سامانه
        محاسبه می‌شود.
      </p>
    </div>
  );
}
