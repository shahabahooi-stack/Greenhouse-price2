import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Input } from "./input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";
import { Switch } from "./switch";
import { TableHead } from "./table";
import { Textarea } from "./textarea";

describe("shared control styles", () => {
  it("keeps the Radix switch track and thumb geometry valid in both directions", () => {
    render(
      <>
        <div dir="ltr">
          <Switch aria-label="left to right" defaultChecked />
        </div>
        <div dir="rtl">
          <Switch aria-label="right to left" defaultChecked />
        </div>
      </>,
    );

    const ltrSwitch = screen.getByRole("switch", { name: "left to right" });
    const rtlSwitch = screen.getByRole("switch", { name: "right to left" });
    const ltrThumb = ltrSwitch.firstElementChild;
    const rtlThumb = rtlSwitch.firstElementChild;

    expect(ltrSwitch).toHaveClass("h-6", "w-11", "focus-visible:ring-4");
    expect(rtlSwitch).toHaveClass("h-6", "w-11", "focus-visible:ring-4");
    expect(ltrThumb).toHaveClass("data-[state=checked]:translate-x-[22px]");
    expect(ltrThumb).toHaveClass("rtl:data-[state=checked]:-translate-x-[22px]");
    expect(rtlThumb).toHaveClass("data-[state=unchecked]:translate-x-0.5");
    expect(rtlThumb).toHaveClass("rtl:data-[state=unchecked]:-translate-x-0.5");

    fireEvent.click(rtlSwitch);
    expect(rtlSwitch).toHaveAttribute("data-state", "unchecked");
  });

  it("shows consistent invalid rings on input, textarea, and select triggers", () => {
    render(
      <>
        <Input aria-label="invalid input" aria-invalid="true" />
        <Textarea aria-label="invalid textarea" aria-invalid="true" />
        <Select>
          <SelectTrigger aria-label="invalid select" aria-invalid="true">
            <SelectValue placeholder="Choose" />
          </SelectTrigger>
        </Select>
      </>,
    );

    for (const control of [
      screen.getByRole("textbox", { name: "invalid input" }),
      screen.getByRole("textbox", { name: "invalid textarea" }),
      screen.getByRole("combobox", { name: "invalid select" }),
    ]) {
      expect(control).toHaveClass("aria-invalid:border-destructive");
      expect(control).toHaveClass("aria-invalid:ring-4");
    }
    expect(screen.getByRole("textbox", { name: "invalid input" })).toHaveClass(
      "h-10",
      "focus-visible:ring-4",
    );
    expect(screen.getByRole("textbox", { name: "invalid textarea" })).toHaveClass(
      "min-h-[64px]",
      "focus-visible:ring-4",
    );
    expect(screen.getByRole("combobox", { name: "invalid select" })).toHaveClass(
      "h-10",
      "focus:ring-4",
    );
  });

  it("places the Select indicator and reserved space at inline-end", () => {
    render(
      <Select defaultOpen>
        <SelectTrigger aria-label="directional select">
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="one">One</SelectItem>
        </SelectContent>
      </Select>,
    );

    const item = screen.getByRole("option", { name: "One" });
    expect(item).toHaveClass("ps-2", "pe-8");
    expect(item.querySelector("span")).toHaveClass("end-2");
  });

  it("uses text-direction-aware table heading alignment", () => {
    render(
      <table>
        <thead>
          <tr>
            <TableHead>Heading</TableHead>
          </tr>
        </thead>
      </table>,
    );

    expect(screen.getByRole("columnheader")).toHaveClass("text-start");
  });
});
