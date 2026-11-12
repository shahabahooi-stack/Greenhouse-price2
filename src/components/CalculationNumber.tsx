import { useEffect, useRef, useState } from "react";

/** Presentation only: never feeds interpolated values back into the quote. */
export function CalculationNumber({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [display, setDisplay] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = value;
      setDisplay(value);
      return;
    }
    const from = current.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / 420, 1);
      const next = progress === 1 ? value : from + (value - from) * (1 - (1 - progress) ** 3);
      current.current = next;
      setDisplay(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <span className="calc-number" data-moving={display !== value} aria-label={new Intl.NumberFormat("fa-IR", { maximumFractionDigits: decimals }).format(value)}>
      <span aria-hidden="true">{new Intl.NumberFormat("fa-IR", { maximumFractionDigits: decimals }).format(display)}</span>
    </span>
  );
}