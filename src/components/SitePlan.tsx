import { useMemo, useState } from "react";
import type { Inputs } from "@/lib/metrage";

type Pt = { e: number; n: number };
const fa = (n: number, d = 1) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: d }).format(n);

const DEFAULT: Pt[] = [
  { e: 512300, n: 3950200 },
  { e: 512380, n: 3950210 },
  { e: 512390, n: 3950140 },
  { e: 512310, n: 3950120 },
];

function polyArea(p: Pt[]) {
  let s = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; s += a.e * b.n - b.e * a.n; }
  return Math.abs(s) / 2;
}
function inside(x: number, y: number, p: Pt[]) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]!, b = p[j]!;
    if ((a.n > y) !== (b.n > y) && x < ((b.e - a.e) * (y - a.n)) / (b.n - a.n) + a.e) c = !c;
  }
  return c;
}

export function SitePlan({ p }: { p: Inputs }) {
  const [pts, setPts] = useState<Pt[]>(DEFAULT);
  const [rot, setRot] = useState(0);
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [zone, setZone] = useState("39");
  const [slopeEW, setSlopeEW] = useState(0); // % شیب زمین شرق→غرب
  const [slopeNS, setSlopeNS] = useState(0); // % شیب زمین شمال→جنوب

  const valid = pts.length >= 3 && pts.every((q) => Number.isFinite(q.e) && Number.isFinite(q.n));
  const W = p.spans * p.width, L = p.length;

  const g = useMemo(() => {
    if (!valid) return null;
    const cx = pts.reduce((s, q) => s + q.e, 0) / pts.length + dx;
    const cy = pts.reduce((s, q) => s + q.n, 0) / pts.length + dy;
    const r = (rot * Math.PI) / 180;
    const corners = [[-W / 2, -L / 2], [W / 2, -L / 2], [W / 2, L / 2], [-W / 2, L / 2]].map(([x, y]) => ({
      e: cx + x! * Math.cos(r) - y! * Math.sin(r),
      n: cy + x! * Math.sin(r) + y! * Math.cos(r),
    }));
    const all = [...pts, ...corners];
    const minE = Math.min(...all.map((q) => q.e)), maxE = Math.max(...all.map((q) => q.e));
    const minN = Math.min(...all.map((q) => q.n)), maxN = Math.max(...all.map((q) => q.n));
    const fits = corners.every((c) => inside(c.e, c.n, pts));
    const landW = maxE - minE, landL = maxN - minN;
    return { corners, minE, maxE, minN, maxN, fits, cx, cy, r, landW, landL };
  }, [pts, rot, dx, dy, W, L, valid]);

  const upd = (i: number, k: keyof Pt, v: string) => setPts(pts.map((q, j) => (j === i ? { ...q, [k]: Number(v) } : q)));

  let svg = null;
  if (g) {
    const span = Math.max(g.maxE - g.minE, g.maxN - g.minN) || 1;
    const pad = span * 0.12, fs = span * 0.032;
    const X = (e: number) => e - g.minE + pad;
    const Y = (n: number) => g.maxN - n + pad;
    const vw = g.maxE - g.minE + pad * 2, vh = g.maxN - g.minN + pad * 2;
    const poly = (a: Pt[]) => a.map((q) => `${X(q.e)},${Y(q.n)}`).join(" ");
    // span lines inside greenhouse
    const lines = [];
    for (let s = 1; s < p.spans; s++) {
      const x = -W / 2 + s * p.width;
      const a = { e: g.cx + x * Math.cos(g.r) - (-L / 2) * Math.sin(g.r), n: g.cy + x * Math.sin(g.r) + (-L / 2) * Math.cos(g.r) };
      const b = { e: g.cx + x * Math.cos(g.r) - (L / 2) * Math.sin(g.r), n: g.cy + x * Math.sin(g.r) + (L / 2) * Math.cos(g.r) };
      lines.push(<line key={s} x1={X(a.e)} y1={Y(a.n)} x2={X(b.e)} y2={Y(b.n)} className="stroke-primary" strokeWidth={span * 0.003} strokeDasharray={`${span * 0.01} ${span * 0.008}`} />);
    }
    svg = (
      <svg viewBox={`0 0 ${vw} ${vh}`} className="w-full rounded-xl bg-muted/40" style={{ maxHeight: 620 }}>
        <polygon points={poly(pts)} className="fill-secondary stroke-foreground" strokeWidth={span * 0.004} />
        {pts.map((q, i) => {
          const b = pts[(i + 1) % pts.length]!;
          const d = Math.hypot(b.e - q.e, b.n - q.n);
          return (
            <g key={i}>
              <circle cx={X(q.e)} cy={Y(q.n)} r={span * 0.01} className="fill-foreground" />
              <text x={X(q.e)} y={Y(q.n) - fs * 0.8} fontSize={fs} textAnchor="middle" className="fill-foreground font-bold">{fa(i + 1, 0)}</text>
              <text x={X((q.e + b.e) / 2)} y={Y((q.n + b.n) / 2)} fontSize={fs * 0.85} textAnchor="middle" className="fill-muted-foreground" direction="rtl" unicodeBidi="plaintext">{fa(d)} م</text>
            </g>
          );
        })}
        <polygon points={poly(g.corners)} className={g.fits ? "fill-primary/30 stroke-primary" : "fill-destructive/30 stroke-destructive"} strokeWidth={span * 0.005} />
        {lines}
        {/* land overall dimensions: width (E-W) bottom, length (N-S) left */}
        <line x1={X(g.minE)} y1={vh - pad * 0.35} x2={X(g.maxE)} y2={vh - pad * 0.35} className="stroke-primary" strokeWidth={span * 0.003} />
        <text x={X((g.minE + g.maxE) / 2)} y={vh - pad * 0.35 + fs * 1.3} fontSize={fs} textAnchor="middle" className="fill-primary font-bold" direction="rtl" unicodeBidi="plaintext">عرض زمین {fa(g.landW)} م</text>
        <line x1={pad * 0.35} y1={Y(g.minN)} x2={pad * 0.35} y2={Y(g.maxN)} className="stroke-primary" strokeWidth={span * 0.003} />
        <text x={pad * 0.35 - fs * 0.5} y={Y((g.minN + g.maxN) / 2)} fontSize={fs} textAnchor="middle" className="fill-primary font-bold" direction="rtl" unicodeBidi="plaintext" transform={`rotate(-90 ${pad * 0.35 - fs * 0.5} ${Y((g.minN + g.maxN) / 2)})`}>طول زمین {fa(g.landL)} م</text>
        {/* land slope arrows */}
        {slopeEW !== 0 && (
          <g transform={`translate(${X(g.cx)} ${Y(g.cy) - L / 2 - span * 0.06})`}>
            <line x1={-span * 0.09} y1={0} x2={span * 0.09} y2={0} className="stroke-accent-foreground" strokeWidth={span * 0.006} markerEnd="url(#arr)" transform={`scale(${slopeEW > 0 ? 1 : -1} 1)`} />
            <text y={-fs * 0.7} fontSize={fs * 0.85} textAnchor="middle" className="fill-accent-foreground font-bold" direction="rtl" unicodeBidi="plaintext">شیب شرق‌غرب {fa(Math.abs(slopeEW))}٪</text>
          </g>
        )}
        {slopeNS !== 0 && (
          <g transform={`translate(${X(g.cx) + W / 2 + span * 0.07} ${Y(g.cy)})`}>
            <line x1={0} y1={-span * 0.09} x2={0} y2={span * 0.09} className="stroke-accent-foreground" strokeWidth={span * 0.006} markerEnd="url(#arr)" transform={`scale(1 ${slopeNS > 0 ? 1 : -1})`} />
            <text x={fs * 0.7} fontSize={fs * 0.85} textAnchor="start" className="fill-accent-foreground font-bold" direction="rtl" unicodeBidi="plaintext">شیب شمال‌جنوب {fa(Math.abs(slopeNS))}٪</text>
          </g>
        )}
        <defs>
          <marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0 0 L6 3 L0 6Z" className="fill-accent-foreground" />
          </marker>
        </defs>
        <text x={X(g.cx)} y={Y(g.cy)} fontSize={fs} textAnchor="middle" className="fill-foreground font-bold" direction="rtl" unicodeBidi="plaintext">گلخانه {fa(W)}×{fa(L)}</text>
        {/* north arrow */}
        <g transform={`translate(${vw - pad * 0.6} ${pad * 0.9})`}>
          <path d={`M0 ${-fs * 1.6} L${fs * 0.6} 0 L0 ${-fs * 0.5} L${-fs * 0.6} 0Z`} className="fill-foreground" />
          <text y={fs * 1.1} fontSize={fs} textAnchor="middle" className="fill-foreground font-bold">N</text>
        </g>
      </svg>
    );
  }

  const inp = "w-full rounded-lg border border-input bg-background px-2 py-1.5 text-sm tabular-nums";
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-4 shadow-sm">
        <h3 className="mb-1 font-display font-bold">جانمایی گلخانه در زمین (پلان بالا)</h3>
        <p className="mb-3 text-xs text-muted-foreground">مختصات UTM گوشه‌های زمین را به ترتیب دور زمین وارد کنید (به متر).</p>
        <label className="mb-3 flex items-center gap-2 text-sm">زون UTM
          <input className={inp + " max-w-20"} value={zone} onChange={(e) => setZone(e.target.value)} dir="ltr" />
        </label>
        <div className="space-y-2">
          <div className="grid grid-cols-[2rem_1fr_1fr_2rem] gap-2 text-xs text-muted-foreground"><span>#</span><span>X (Easting)</span><span>Y (Northing)</span><span /></div>
          {pts.map((q, i) => (
            <div key={i} className="grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2">
              <span className="text-sm font-bold">{fa(i + 1, 0)}</span>
              <input dir="ltr" type="number" className={inp} value={q.e} onChange={(e) => upd(i, "e", e.target.value)} />
              <input dir="ltr" type="number" className={inp} value={q.n} onChange={(e) => upd(i, "n", e.target.value)} />
              <button disabled={pts.length <= 3} onClick={() => setPts(pts.filter((_, j) => j !== i))} className="text-destructive disabled:opacity-30">✕</button>
            </div>
          ))}
          <button onClick={() => { const l = pts[pts.length - 1]!; setPts([...pts, { e: l.e + 10, n: l.n }]); }} className="rounded-full bg-secondary px-4 py-1.5 text-sm font-semibold">+ افزودن نقطه</button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="text-sm">چرخش گلخانه: {fa(rot, 0)}°
            <input type="range" min={-90} max={90} value={rot} onChange={(e) => setRot(Number(e.target.value))} className="w-full accent-primary" />
          </label>
          <label className="text-sm">جابجایی شرقی/غربی (م)
            <input type="number" className={inp} value={dx} onChange={(e) => setDx(Number(e.target.value))} />
          </label>
          <label className="text-sm">جابجایی شمالی/جنوبی (م)
            <input type="number" className={inp} value={dy} onChange={(e) => setDy(Number(e.target.value))} />
          </label>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">شیب زمین شرق→غرب (٪)
            <input type="number" step="0.1" className={inp} value={slopeEW} onChange={(e) => setSlopeEW(Number(e.target.value))} />
          </label>
          <label className="text-sm">شیب زمین شمال→جنوب (٪)
            <input type="number" step="0.1" className={inp} value={slopeNS} onChange={(e) => setSlopeNS(Number(e.target.value))} />
          </label>
        </div>
      </div>
      <div className="rounded-2xl border bg-card p-4 shadow-sm">
        {svg ?? <p className="text-sm text-destructive">حداقل ۳ نقطه معتبر وارد کنید.</p>}
        {g && (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span>ابعاد زمین: <b>{fa(g.landW)} × {fa(g.landL)} م</b></span>
            <span>مساحت زمین: <b>{fa(polyArea(pts), 0)} م²</b></span>
            <span>مساحت گلخانه: <b>{fa(W * L, 0)} م²</b></span>
            {(slopeEW !== 0 || slopeNS !== 0) && (
              <span>شیب زمین: <b>شرق‌غرب {fa(Math.abs(slopeEW))}٪ · شمال‌جنوب {fa(Math.abs(slopeNS))}٪</b></span>
            )}
            <span>اشغال: <b>{fa((W * L * 100) / (polyArea(pts) || 1))}٪</b></span>
            <span className={g.fits ? "text-primary font-semibold" : "text-destructive font-semibold"}>{g.fits ? "✓ گلخانه داخل زمین جا می‌شود" : "✕ گلخانه از زمین بیرون زده — جابجا یا بچرخانید"}</span>
          </div>
        )}
      </div>
    </div>
  );
}
