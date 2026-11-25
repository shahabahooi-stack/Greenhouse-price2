import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  formatPersianDate,
  normalizeDateDigits,
  parsePersianDate,
} from "@/lib/erp-operations";
import { cn } from "@/lib/utils";

const faDigits = (value: string) => value.replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)] ?? digit);

/**
 * ورودی تاریخ شمسی.
 *
 * مقدار ورودی و خروجی همان ISO میلادی (`YYYY-MM-DD`) است تا در دیتابیس مثل قبل
 * ذخیره شود، ولی کاربر همیشه تاریخ شمسی را می‌بیند و تایپ می‌کند.
 * ارقام فارسی و لاتین هر دو پذیرفته می‌شوند و جداکننده می‌تواند `/` یا `-` باشد.
 */
export function FaDateInput({
  value,
  onChange,
  ariaLabel,
  className,
  disabled,
  placeholder = "۱۴۰۵/۰۸/۲۲",
}: {
  value: string;
  onChange: (isoDate: string) => void;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState(() => (value ? faDigits(formatPersianDate(value)) : ""));
  const [invalid, setInvalid] = useState(false);
  const lastEmitted = useRef<string | null>(null);

  /* اگر مقدار از بیرون عوض شود (بارگذاری یا انتخاب امروز) متن هم به‌روز می‌شود،
     ولی تغییر خود کاربر وسط تایپ دست‌کاری نمی‌شود. */
  useEffect(() => {
    if (value === lastEmitted.current) return;
    lastEmitted.current = value;
    setText(value ? faDigits(formatPersianDate(value)) : "");
    setInvalid(false);
  }, [value]);

  const handleChange = (next: string) => {
    setText(next);
    const trimmed = next.trim();
    if (!trimmed) {
      setInvalid(false);
      lastEmitted.current = "";
      onChange("");
      return;
    }
    const iso = parsePersianDate(trimmed);
    if (iso) {
      if (iso !== lastEmitted.current) {
        lastEmitted.current = iso;
        onChange(iso);
      }
      setInvalid(false);
      return;
    }
    setInvalid(true);
  };

  const handleBlur = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setText("");
      setInvalid(false);
      return;
    }
    const iso = parsePersianDate(trimmed);
    if (!iso) {
      setInvalid(true);
      return;
    }
    setText(faDigits(formatPersianDate(iso)));
    setInvalid(false);
  };

  return (
    <div className={cn("min-w-0", className)}>
      <Input
        dir="ltr"
        inputMode="numeric"
        autoComplete="off"
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        title="تاریخ شمسی؛ نمونه: ۱۴۰۵/۰۸/۲۲"
        disabled={disabled}
        placeholder={placeholder}
        value={text}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={handleBlur}
        className={cn(
          "h-10 rounded-xl text-center tracking-wide",
          invalid && "border-destructive focus-visible:ring-destructive/30",
        )}
      />
      {invalid && (
        <p className="mt-1 text-[10px] font-semibold text-destructive">
          تاریخ شمسی معتبر نیست؛ نمونه: ۱۴۰۵/۰۸/۲۲
        </p>
      )}
    </div>
  );
}
