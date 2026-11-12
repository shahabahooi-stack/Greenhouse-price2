import { useEffect, useRef } from "react";

/** Presentation only: animates text directly in the DOM, never feeds values back into the quote. */
export function CalculationNumber({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const fmt = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: decimals });
  const ref = useRef<HTMLSpanElement>(null);
  const wrap = useRef<HTMLSpanElement>(null);
  const current = useRef(value);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = current.current;
    if (from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = value;
      el.textContent = fmt.format(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    wrap.current?.setAttribute("data-moving", "true");
    const tick = (now: number) => {
      const t = Math.min((now - start) / 420, 1);
      const next = t === 1 ? value : from + (value - from) * (1 - (1 - t) ** 3);
      current.current = next;
      el.textContent = fmt.format(next);
      if (t < 1) frame = requestAnimationFrame(tick);
      else wrap.current?.setAttribute("data-moving", "false");
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, decimals]);
  return (
    <span ref={wrap} className="calc-number" data-moving="false" aria-label={fmt.format(value)}>
      <span ref={ref} aria-hidden="true">{fmt.format(current.current)}</span>
    </span>
  );
}
