import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FaDateInput } from "./fa-date-input";
import { formatPersianDate } from "@/lib/erp-operations";

describe("FaDateInput", () => {
  it("selects a Jalali calendar day and emits an ISO date", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <FaDateInput value="" onChange={onChange} ariaLabel="تاریخ آزمون" />,
    );

    fireEvent.click(screen.getByRole("button", { name: "تاریخ آزمون" }));

    const dayButton = document.querySelector<HTMLButtonElement>("button[data-day]");
    expect(dayButton).not.toBeNull();
    fireEvent.click(dayButton!);

    const isoDate = onChange.mock.calls[0]?.[0];
    expect(isoDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    rerender(<FaDateInput value={isoDate} onChange={onChange} ariaLabel="تاریخ آزمون" />);
    const expectedPersianDate = formatPersianDate(isoDate).replace(
      /\d/g,
      (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)] ?? digit,
    );
    expect(screen.getByRole("button", { name: "تاریخ آزمون" })).toHaveTextContent(
      expectedPersianDate,
    );
  });

  it("supports clearing an optional date", () => {
    const onChange = vi.fn();
    render(<FaDateInput value="2026-03-21" onChange={onChange} ariaLabel="تاریخ آزمون" />);

    fireEvent.click(screen.getByRole("button", { name: "تاریخ آزمون" }));
    fireEvent.click(screen.getByRole("button", { name: "پاک کردن" }));

    expect(onChange).toHaveBeenCalledWith("");
  });
});
