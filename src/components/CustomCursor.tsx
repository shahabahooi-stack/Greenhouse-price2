import { useEffect } from "react";

// Additive dot & ring cursor overlay; native cursor stays visible.
export function CustomCursor() {
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let teardown: (() => void) | null = null;

    const mount = () => {
      const color = "#5fe6a0";
      const RING = 36, DOT = 6, FOLLOW = 0.14, HOVER = 1.9;
      const base = "position:fixed;left:0;top:0;pointer-events:none;will-change:transform;border-radius:50%;z-index:2147483647;opacity:0;transition:opacity .2s;";
      const ring = document.createElement("div");
      ring.setAttribute("aria-hidden", "true");
      ring.style.cssText = base + `width:${RING}px;height:${RING}px;box-sizing:border-box;border:1.5px solid ${color};background:transparent;`;
      const dot = document.createElement("div");
      dot.setAttribute("aria-hidden", "true");
      dot.style.cssText = base + `width:${DOT}px;height:${DOT}px;background:${color};`;
      document.body.append(ring, dot);

      let x = -100, y = -100, rx = x, ry = y, s = 1, over = false, raf = 0;
      const move = (e: PointerEvent) => {
        x = e.clientX; y = e.clientY;
        const target = e.target as Element | null;
        over = !!target?.closest("a, button, input, select, textarea, [role=button], [role=tab]");
        ring.style.opacity = dot.style.opacity = "1";
      };
      const leave = () => { over = false; ring.style.opacity = dot.style.opacity = "0"; };
      const tick = () => {
        rx += (x - rx) * FOLLOW; ry += (y - ry) * FOLLOW;
        s += ((over ? HOVER : 1) - s) * 0.22;
        ring.style.transform = `translate(${rx - RING / 2}px, ${ry - RING / 2}px) scale(${s})`;
        dot.style.transform = `translate(${x - DOT / 2}px, ${y - DOT / 2}px)`;
        raf = requestAnimationFrame(tick);
      };
      window.addEventListener("pointermove", move, { passive: true });
      document.documentElement.addEventListener("pointerleave", leave);
      raf = requestAnimationFrame(tick);
      teardown = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", move);
        document.documentElement.removeEventListener("pointerleave", leave);
        ring.remove(); dot.remove();
        teardown = null;
      };
    };

    const sync = () => {
      const want = fine.matches && !reduce.matches;
      if (want && !teardown) mount();
      else if (!want && teardown) teardown();
    };
    sync();
    fine.addEventListener("change", sync);
    reduce.addEventListener("change", sync);
    return () => {
      fine.removeEventListener("change", sync);
      reduce.removeEventListener("change", sync);
      teardown?.();
    };
  }, []);
  return null;
}
