import { lazy, Suspense, useState } from "react";
import { ClientOnly } from '@tanstack/react-router';
import type { Inputs } from "@/lib/metrage";
import { corridorWidth, DEFAULT_GUTTER_SLOPE, greenhouseSegments, gutterRuns, hasCorridor, totalLength } from '@/lib/greenhouse-layout';
import { DrawingDimension } from './DrawingDimension';
import { GreenhouseSide } from './GreenhouseSide';
import { Button } from '@/components/ui/button';

const fa = (n: number, d = 1) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: d }).format(n);
const CROWN_RISE = 2.4;
const GreenhouseModel = lazy(() => import('./three/GreenhouseModel'));

function positions(len: number, step: number) {
  const n = Math.ceil(len / step);
  return Array.from({ length: n + 1 }, (_, i) => (i === n ? len : i * step));
}

export function GreenhouseDrawings({ p }: { p: Inputs }) {
  const [view, setView] = useState<"plan" | "front" | "side" | "three">("plan");
  const [gutterSlope, setGutterSlope] = useState(DEFAULT_GUTTER_SLOPE); // شیب طولی ناودان ٪
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="flex flex-wrap gap-1 border-b border-border bg-secondary p-1.5">
        {([["plan", "پلان فونداسیون (بالا)"], ["front", "نمای روبرو"], ["side", "نمای کنار"], ["three", "نمای سه‌بعدی"]] as const).map(([v, l]) => (
          <Button key={v} variant={view === v ? 'default' : 'ghost'} onClick={() => setView(v)} className="flex-1" size="sm">{l}</Button>
        ))}
      </div>
      <div className="border-b border-border bg-muted/40 px-3 py-2" dir="rtl">
        <label className="flex flex-wrap items-center gap-2 text-sm">شیب طولی ناودان (٪)
          <input type="number" step="0.1" min={0} className="w-20 rounded-lg border border-input bg-background px-2 py-1 text-sm tabular-nums" value={gutterSlope} onChange={(e) => setGutterSlope(Number(e.target.value))} />
          <span className="text-xs text-muted-foreground">اختلاف تراز {hasCorridor(p) ? 'هر سازه تا کوریدور' : 'دو سر ناودان'}: {fa((gutterSlope * p.length / (hasCorridor(p) ? 2 : 1)) / 100, 2)} متر</span>
        </label>
      </div>
      <div className={view === 'three' ? '' : 'p-3'} dir="ltr">{view === 'three' ? <ClientOnly><Suspense fallback={<p className="py-24 text-center text-muted-foreground">در حال آماده‌سازی نمای سه‌بعدی…</p>}><GreenhouseModel p={p} slope={gutterSlope} /></Suspense></ClientOnly> : view === "plan" ? <Plan p={p} gutterSlope={gutterSlope} /> : view === 'side' ? <GreenhouseSide p={p} slope={gutterSlope} /> : <Front p={p} />}</div>
    </div>
  );
}

export function Plan({ p, gutterSlope }: { p: Inputs; gutterSlope: number }) {
  const sp = p.structure === "spanish";
  const W = p.width * p.spans;
  const L = totalLength(p);
  const segments = greenhouseSegments(p);
  const side = segments.flatMap(segment => positions(segment.length, sp ? 2.5 : 3).map(y => y + segment.start));
  const mid = segments.flatMap(segment => positions(segment.length, sp ? 5 : 3).map(y => y + segment.start));
  const pad = 190;
  const s = Math.min(700 / W, 900 / L);
  const w = W * s, h = L * s;
  const lines = Array.from({ length: p.spans + 1 }, (_, i) => i * p.width);
  const k = (w + pad * 2) / 420;
  const count = side.length * 2 + mid.length * Math.max(0, p.spans - 1);
  return (
    <>
      <svg viewBox={`0 0 ${w + pad * 2} ${h + pad * 2}`} className="w-full" style={{ maxHeight: 640 }}>
        <rect x={pad} y={pad} width={w} height={h} className="fill-secondary stroke-primary" strokeWidth={2} />
        {segments.map((segment, index) => <g key={index}>
          <rect x={pad} y={pad + segment.start * s} width={w} height={segment.length * s} className="fill-secondary stroke-primary" strokeWidth={2} />
          {lines.map((x, i) => <line key={i} x1={pad + x * s} y1={pad + segment.start * s} x2={pad + x * s} y2={pad + (segment.start + segment.length) * s} className="stroke-muted-foreground" strokeDasharray="6 4" />)}
        </g>)}
        {hasCorridor(p) && <g data-testid="foundation-corridor">
          <rect x={pad} y={pad + p.length / 2 * s} width={w} height={corridorWidth(p) * s} className="fill-accent/40 stroke-accent-foreground" strokeWidth={2} />
          <text x={pad + w / 2} y={pad + (p.length / 2 + corridorWidth(p) / 2) * s} textAnchor="middle" dominantBaseline="middle" fontSize={12 * k} className="fill-accent-foreground" direction="rtl" unicodeBidi="plaintext">کوریدور {fa(corridorWidth(p))} م</text>
          {segments.map((segment, index) => <text key={index} x={pad + w / 2} y={pad + (segment.start + segment.length / 2) * s} textAnchor="middle" className="fill-foreground" fontSize={13 * k} direction="rtl" unicodeBidi="plaintext">سازهٔ {fa(segment.length)} متری</text>)}
        </g>}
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
        <DrawingDimension x1={pad - 130} y1={pad + h} x2={pad - 130} y2={pad} label={`طول کل ${fa(L)} م`} fontSize={15 * k} offset={-35} />
        {hasCorridor(p) && <>
          {segments.map((segment, index) => <DrawingDimension key={index} x1={pad - 40} y1={pad + (segment.start + segment.length) * s} x2={pad - 40} y2={pad + segment.start * s} label={`سازه ${fa(segment.length)} م`} fontSize={13 * k} offset={-25} />)}
          <DrawingDimension x1={pad - 40} y1={pad + (p.length / 2 + corridorWidth(p)) * s} x2={pad - 40} y2={pad + p.length / 2 * s} label={`${fa(corridorWidth(p))} م`} fontSize={12 * k} offset={-25} />
        </>}
        {/* gutter slope arrow along length */}
        {gutterSlope > 0 && (
          <g>
            {gutterRuns(p).map((run, index) => <g key={index} data-testid={`plan-slope-${index}`}>
              <line x1={pad + w + 30} y1={pad + run.from * s} x2={pad + w + 30} y2={pad + run.to * s} className="stroke-accent-foreground" strokeWidth={2.5} markerEnd="url(#garr)" />
              <text direction="rtl" unicodeBidi="plaintext" x={pad + w + 65} y={pad + (run.start + run.length / 2) * s} textAnchor="middle" className="fill-accent-foreground" fontSize={12 * k} fontWeight={700} transform={`rotate(-90 ${pad + w + 65} ${pad + (run.start + run.length / 2) * s})`}>شیب ناودان {fa(gutterSlope)}٪</text>
            </g>)}
            <defs>
              <marker id="garr" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
                <path d="M0 0 L8 4 L0 8Z" className="fill-accent-foreground" />
              </marker>
            </defs>
          </g>
        )}
      </svg>
      <p className="mt-2 text-center text-sm text-muted-foreground" dir="rtl">
        {fa(count, 0)} پایه · کناری هر {fa(sp ? 2.5 : 3)} متر · میانی هر {fa(sp ? 5 : 3)} متر · فونداسیون ۶۰×۶۰×۸۰ سانت{gutterSlope > 0 ? ` · شیب طولی ناودان ${fa(gutterSlope)}٪ (اختلاف تراز ${hasCorridor(p) ? 'هر سازه ' : ''}${fa((gutterSlope * p.length / (hasCorridor(p) ? 2 : 1)) / 100, 2)} متر)` : ""}
      </p>
    </>
  );
}

const bez = (a: number, b: number, c: number, t: number) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c;

// A short dark arc drawn on one slope of the arch, starting at the crown: marks the roof-window row.
// Points come back in meter space; the caller turns them into drawing coordinates.
function skyArc(x0: number, x1: number, W: number, H: number, top: number, side: "l" | "r"): [number, number][] {
  const xm = (x0 + x1) / 2;
  const px: [number, number, number] = side === "l" ? [x0, x0 + W * 0.08, xm] : [x1, x1 - W * 0.08, xm];
  const py: [number, number, number] = [H, top - 0.3, top];
  const [ax, bx, cx] = px;
  const [ay, by, cy] = py;
  const tEnd = 0.4;    // how far down the slope the row runs
  const steps = 18;
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = 1 - (1 - tEnd) * (i / steps);              // 1 = crown, then down the slope
    pts.push([bez(ax, bx, cx, t), bez(ay, by, cy, t)]);
  }
  return pts;
}

export function Front({ p }: { p: Inputs }) {
  const W = p.width, n = p.spans, H = p.columnHeight, top = H + CROWN_RISE;
  const total = W * n;
  const s = Math.min(800 / total, 320 / top);
  const padL = 120, padR = 140, padT = 90, padB = 150;
  const gw = total * s, gh = top * s;
  const k = (gw + padL + padR) / 420;
  const X = (m: number) => padL + m * s;
  const Y = (m: number) => padT + gh - m * s;
  const skyN = p.skylight ? Math.min(n, Math.max(1, p.skylightSpans)) : 0;
  const arcs: [number, number][][] = [];
  for (let i = 0; i < skyN; i++) {
    const x0 = i * W;
    for (const sd of (p.skylightButterfly ? ["l", "r"] : ["l"]) as ("l" | "r")[])
      arcs.push(skyArc(x0, x0 + W, W, H, top, sd));
  }
  const arcPath = (pts: [number, number][]) =>
    pts.map(([x, y], i) => `${i ? "L" : "M"} ${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join(" ");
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
        {/* roof-window rows: dark arcs that start at the crown */}
        {arcs.map((pts, i) => (
          <path key={`sky${i}`} d={arcPath(pts)} fill="none" className="stroke-foreground" strokeWidth={4.5} strokeLinecap="round" />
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
          خط تیرهٔ قوسی = محل پنجره سقفی، از نوک تاج روی شیب · {fa(skyN, 0)} دهانه · {p.skylightButterfly ? "دوطرفه، روی هر دو شیب" : "یک‌طرفه، روی شیب چپ"}
        </p>
      )}
    </>
  );
}
