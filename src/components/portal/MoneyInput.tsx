import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { formatThousandsInput } from "@/lib/erp-operations";

type MoneyInputProps = Omit<ComponentProps<typeof Input>, "type" | "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
};

/** فیلد مبلغ حسابداری: هنگام تایپ، جداکنندهٔ ویرگول هر سه رقم را نشان می‌دهد. */
export function groupedAmountInput(value: string) {
  return formatThousandsInput(value);
}

export function MoneyInput({ value, onChange, ...props }: MoneyInputProps) {
  return (
    <Input
      inputMode="numeric"
      dir="ltr"
      className="text-left tabular-nums"
      {...props}
      value={value}
      onChange={(event) => onChange(formatThousandsInput(event.target.value))}
    />
  );
}
