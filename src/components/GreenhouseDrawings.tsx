import { useState } from "react";
import type { Inputs } from "@/lib/metrage";

const fa = (n: number, d = 1) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: d }).format(n);
const CROWN_RISE = 2.4;

function positions(len: number, step: number) {
  const n = Math.ceil(len / step);
  return Array.from({ length: n + 1 }, (_, i) => (i === n ? len : i * step));
}

export function GreenhouseDrawings({ p }: { p: Inputs }) {
  const [view, setView] = useState<"plan" | "front">("plan");
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="flex gap-1 border-b border-border bg-secondary p-1.5">
        {([["plan", "پلان فونداسیون (بالا)"], ["front", "نمای روبرو"]] as const).map(([v, l]) => (
          <button key={v} onClick={() => setView(v)} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${view === v ? "bg-card text-primary shadow" : "text-muted-foreground"}`}>{l}</button>
        ))}
      </div>
      <div className="p-3" dir="ltr">{view === "plan" ? <Plan p={p} /> : <Front p={p} />}</div>
    </div>
  );
}

function Plan({ p }: { p: Inputs }) {
  const sp = p.structure === "spanish";
  const W = p.width * p.spans;
  const L = p.length;
  const side = positions(L, sp ? 2.5 : 3);
  const mid = positions(L, sp ? 5 : 3);
  const pad = 110;
  const s = Math.min(700 / W, 900 / L);
  const w = W * s, h = L * s;
  const lines = Array.from({ length: p.spans + 1 }, (_, i) => i * p.width);
  const k = (w + pad * 2) / 420;
  const count = side.length * 2 + mid.length * Math.max(0, p.spans - 1);
  return (
    <>
      <svg viewBox={`0 0 ${w + pad * 2} ${h + pad * 2}`} className="w-full" style={{ maxHeight: 640 }}>
        <rect x={pad} y={pad} width={w} height={h} className="fill-secondary stroke-primary" strokeWidth={2} />
        {lines.map((x, i) => (
          <line key={i} x1={pad + x * s} y1={pad} x2={pad + x * s} y2={pad + h} className="stroke-muted-foreground" strokeDasharray="6 4" />
        ))}
        {lines.map((x, i) => {
          const ys = i === 0 || i === p.spans ? side : mid;
          return ys.map((y, j) => (
            <rect key={`${i}-${j}`} x={pad + x * s - 5} y={pad + y * s - 5} width={10} height={10} className="fill-primary" />
          ));
        })}
        {Array.from({ length: p.spans }, (_, i) => (
          <text direction="rtl" unicodeBidi="plaintext" key={i} x={pad + (i + 0.5) * p.width * s} y={pad - 25} textAnchor="middle" className="fill-foreground" fontSize={13 * k}>{fa(p.width)} m</text>
        ))}
        <text direction="rtl" unicodeBidi="plaintext" x={pad + w / 2} y={pad + h + 70} textAnchor="middle" className="fill-primary" fontSize={15 * k} fontWeight={700}>{fa(W)} m</text>
        <text direction="rtl" unicodeBidi="plaintext" x={pad - 55} y={pad + h / 2} textAnchor="middle" className="fill-primary" fontSize={15 * k} fontWeight={700} transform={`rotate(-90 ${pad - 55} ${pad + h / 2})`}>{fa(L)} m</text>
      </svg>
      <p className="mt-2 text-center text-sm text-muted-foreground" dir="rtl">
        {fa(count, 0)} پایه · کناری هر {fa(sp ? 2.5 : 3)} متر · میانی هر {fa(sp ? 5 : 3)} متر · فونداسیون ۶۰×۶۰×۸۰ سانت
      </p>
    </>
  );
}

const bez = (a: number, b: number, c: number, t: number) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c;

type Mark = { x1: number; y1: number; x2: number; y2: number };

// A short line hugging one slope of the arch, just above the pipe: marks the roof-window row.
function skyMark(x0: number, x1: number, W: number, H: number, top: number, side: "l" | "r"): Mark {
  const xm = (x0 + x1) / 2;
  const px: [number, number, number] = side === "l" ? [x0, x0 + W * 0.08, xm] : [x1, x1 - W * 0.08, xm];
  const py: [number, number, number] = [H, top - 0.3, top];
  const [ax, bx, cx] = px;
  const [ay, by, cy] = py;
  const at = (t: number): [number, number] => [bez(ax, bx, cx, t), bez(ay, by, cy, t)];
  const t1 = 0.42, t2 = 0.84, tm = (t1 + t2) / 2;
  const a = at(t1), b = at(t2);
  const dx = 2 * (1 - tm) * (bx - ax) + 2 * tm * (cx - bx);
  const dy = 2 * (1 - tm) * (by - ay) + 2 * tm * (cy - by);
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len, ny = dx / len;
  if (ny < 0) { nx = -nx; ny = -ny; }
  const off = 0.32;
  return { x1: a[0] + nx * off, y1: a[1] + ny * off, x2: b[0] + nx * off, y2: b[1] + ny * off };
}

function Front({ p }: { p: Inputs }) {
  const W = p.width, n = p.spans, H = p.columnHeight, top = H + CROWN_RISE;
  const total = W * n;
  const s = Math.min(800 / total, 320 / top);
  const padL = 120, padR = 140, padT = 90, padB = 150;
  const gw = total * s, gh = top * s;
  const k = (gw + padL + padR) / 420;
  const X = (m: number) => padL + m * s;
  const Y = (m: number) => padT + gh - m * s;
  const skyN = p.skylight ? Math.min(n, Math.max(1, p.skylightSpans)) : 0;
  const marks: Mark[] = [];
  for (let i = 0; i < skyN; i++) {
    const x0 = i * W;
    for (const sd of (p.skylightButterfly ? ["l", "r"] : ["l"]) as ("l" | "r")[])
      marks.push(skyMark(x0, x0 + W, W, H, top, sd));
  }
  return (
    <>
      <svg viewBox={`0 0 ${gw + padL + padR} ${gh + padT + padB}`} className="w-full">
        <line x1={X(-0.5)} y1={Y(0)} x2={X(total + 0.5)} y2={Y(0)} className="stroke-foreground" strokeWidth={2} />
        {Array.from({ length: n }, (_, i) => {
          const x0 = i * W, x1 = x0 + W, xm = x0 + W / 2;
          const d = `M ${X(x0)} ${Y(H)} Q ${X(x0 + W * 0.08)} ${Y(top - 0.3)} ${X(xm)} ${Y(top)} Q ${X(x1 - W * 0.08)} ${Y(top - 0.3)} ${X(x1)} ${Y(H)}`;
          return (
            <g key={i}>
              <path d={d} className="fill-secondary stroke-primary" strokeWidth={2.5} />
              <line x1={X(x0)} y1={Y(H)} x2={X(x1)} y2={Y(H)} className="stroke-muted-foreground" strokeDasharray="4 4" />
              <text direction="rtl" unicodeBidi="plaintext" x={X(xm)} y={Y(0) + 40} textAnchor="middle" className="fill-foreground" fontSize={13 * k}>{fa(W)} m</text>
            </g>
          );
        })}
        {Array.from({ length: n + 1 }, (_, i) => (
          <g key={i}>
            <rect x={X(i * W) - 4} y={Y(H)} width={8} height={H * s} className="fill-primary" />
            <rect x={X(i * W) - 10} y={Y(H) - 5} width={20} height={6} className="fill-accent" />
          </g>
        ))}
        {/* roof-window rows */}
        {marks.map((m, i) => (
          <line key={`sky${i}`} x1={X(m.x1)} y1={Y(m.y1)} x2={X(m.x2)} y2={Y(m.y2)} className="stroke-accent" strokeWidth={4.5} strokeLinecap="round" />
        ))}
        {/* total width */}
        <line x1={X(0)} y1={Y(0) + 70} x2={X(total)} y2={Y(0) + 70} className="stroke-primary" strokeWidth={1.5} />
        <text direction="rtl" unicodeBidi="plaintext" x={X(total / 2)} y={Y(0) + 130} textAnchor="middle" className="fill-primary" fontSize={15 * k} fontWeight={700}>عرض کل {fa(total)} m</text>
        {/* heights */}
        <line x1={X(0) - 40} y1={Y(0)} x2={X(0) - 40} y2={Y(H)} className="stroke-primary" strokeWidth={1.5} />
        <text direction="rtl" unicodeBidi="plaintext" x={X(0) - 75} y={Y(H / 2)} textAnchor="middle" className="fill-primary" fontSize={13 * k} fontWeight={700} transform={`rotate(-90 ${X(0) - 75} ${Y(H / 2)})`}>زیر گاتر {fa(H)} m</text>
        <line x1={X(total) + 40} y1={Y(0)} x2={X(total) + 40} y2={Y(top)} className="stroke-primary" strokeWidth={1.5} />
        <line x1={X(total - W / 2)} y1={Y(top)} x2={X(total) + 44} y2={Y(top)} className="stroke-muted-foreground" strokeDasharray="3 3" />
        <text direction="rtl" unicodeBidi="plaintext" x={X(total) + 95} y={Y(top / 2)} textAnchor="middle" className="fill-primary" fontSize={13 * k} fontWeight={700} transform={`rotate(-90 ${X(total) + 95} ${Y(top / 2)})`}>تا نوک تاج {fa(top)} m</text>
        <text direction="rtl" unicodeBidi="plaintext" x={X(total / 2)} y={padT - 40} textAnchor="middle" className="fill-muted-foreground" fontSize={13 * k}>{fa(n, 0)} دهانه</text>
      </svg>
      {skyN > 0 && (
        <p className="mt-2 text-center text-sm text-muted-foreground" dir="rtl">
          خط کوتاه مورب = محل پنجره سقفی · {fa(skyN, 0)} دهانه · {p.skylightButterfly ? "دوطرفه، روی هر دو شیب" : "یک‌طرفه، روی شیب چپ"}
        </p>
      )}
    </>
  );
}
