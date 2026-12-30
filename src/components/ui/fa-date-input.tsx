import { useEffect, useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatPersianDate } from "@/lib/erp-operations";
import { cn } from "@/lib/utils";

const persianDigits = (value: string) =>
  value.replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)] ?? digit);

function dateFromISO(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return undefined;
  }
  return date;
}

function dateToISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * انتخاب‌گر تاریخ شمسی؛ مقدار کنترل‌شده و خروجی همیشه تاریخ میلادی ISO است.
 * تاریخ از تقویم انتخاب می‌شود و امکان تایپ مستقیم برای جلوگیری از خطای ورود وجود ندارد.
 */
export function FaDateInput({
  value,
  onChange,
  ariaLabel,
  className,
  disabled,
  placeholder = "انتخاب تاریخ",
}: {
  value: string;
  onChange: (isoDate: string) => void;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  const selectedDate = useMemo(() => dateFromISO(value), [value]);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => selectedDate ?? new Date());

  useEffect(() => {
    if (selectedDate) setMonth(selectedDate);
  }, [selectedDate]);

  const selectDate = (date: Date) => {
    onChange(dateToISO(date));
    setOpen(false);
  };

  const today = () => selectDate(new Date());
  const selectedLabel = selectedDate ? persianDigits(formatPersianDate(value)) : "";

  return (
    <div className={cn("min-w-0", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            aria-label={ariaLabel ?? "انتخاب تاریخ شمسی"}
            aria-haspopup="dialog"
            title="انتخاب تاریخ از تقویم شمسی"
            dir="rtl"
            className={cn(
              "h-10 w-full justify-start rounded-xl px-3 text-center font-normal tracking-wide",
              !selectedDate && "text-muted-foreground",
            )}
          >
            <span className="min-w-0 flex-1 truncate">{selectedLabel || placeholder}</span>
            <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
          <PopoverContent
            align="start"
            dir="rtl"
            className="z-[100] w-auto rounded-3xl border-border p-2 shadow-float"
          >
          <Calendar
            mode="single"
            calendarSystem="persian"
            autoFocus
            selected={selectedDate}
            month={month}
            onMonthChange={setMonth}
            onSelect={(date) => {
              if (date) selectDate(date);
            }}
            className="bg-transparent"
          />
          <div className="flex items-center justify-between border-t border-border/70 px-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={today}>
              امروز
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!value}
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              پاک کردن
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
