import type { Inputs } from '@/lib/metrage';
import { corridorWidth, greenhouseSegments, gutterRuns, hasCorridor, totalLength } from '@/lib/greenhouse-layout';
import { DrawingDimension } from './DrawingDimension';

const fa = (n: number) => new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(n);
export function GreenhouseSide({ p, slope }: { p: Inputs; slope: number }) {
  const segments = greenhouseSegments(p), runs = gutterRuns(p), length = totalLength(p);
  const scale = 900 / length, heightScale = 45, base = 390;
  const X = (x: number) => 150 + x * scale;
  const Y = (h: number) => base - h * heightScale;
  const height = (index: number, x: number) => {
    const run = runs[index];
    return p.columnHeight + (run ? Math.abs(x - run.to) * Math.abs(slope) / 100 : 0);
  };
  return <svg viewBox="0 0 1250 640" className="w-full" aria-label="نمای کنار گلخانه">
    <defs><marker id="side-flow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L8 4 L0 8Z" className="fill-accent-foreground" /></marker></defs>
    <line x1={X(0) - 20} y1={base} x2={X(length) + 20} y2={base} className="stroke-foreground" strokeWidth={2} />
    {hasCorridor(p) && <><rect x={X(p.length / 2)} y={base - 15} width={corridorWidth(p) * scale} height={15} className="fill-accent/40" /><text x={X(p.length / 2 + corridorWidth(p) / 2)} y={base + 65} className="fill-accent-foreground" textAnchor="middle" fontSize={16} direction="rtl" unicodeBidi="plaintext">کوریدور</text></>}
    {segments.map((segment, index) => {
      const end = segment.start + segment.length, spacing = p.structure === 'spanish' ? 2.5 : 3;
      const columns = Array.from({ length: Math.ceil(segment.length / spacing) + 1 }, (_, i) => Math.min(i * spacing, segment.length) + segment.start);
      const run = runs[index];
      return <g key={index} data-testid={`side-segment-${index}`}>
        <polygon points={`${X(segment.start)},${base} ${X(segment.start)},${Y(height(index, segment.start) + 2.4)} ${X(end)},${Y(height(index, end) + 2.4)} ${X(end)},${base}`} className="fill-secondary stroke-primary" strokeWidth={2} />
        <line x1={X(segment.start)} y1={Y(height(index, segment.start))} x2={X(end)} y2={Y(height(index, end))} className="stroke-accent-foreground" strokeWidth={4} />
        {columns.map((x, i) => <g key={i}><line x1={X(x)} y1={base} x2={X(x)} y2={Y(height(index, x))} className="stroke-primary" strokeWidth={3} /><line x1={X(x)} y1={Y(height(index, x))} x2={X(x)} y2={Y(height(index, x) + 2.4)} className="stroke-muted-foreground" strokeWidth={1} /><rect x={X(x) - 5} y={base} width={10} height={0.8 * heightScale} className="fill-muted stroke-primary" /></g>)}
        <text x={X(segment.start + segment.length / 2)} y={base + 105} textAnchor="middle" fontSize={16} direction="rtl" unicodeBidi="plaintext" className="fill-foreground">{fa(columns.length)} ستون کناری · فاصله {fa(spacing)} متر</text>
        {run && slope > 0 && <><line x1={X(run.from)} y1={Y(height(index, run.from) + 2.4) - 35} x2={X(run.to)} y2={Y(height(index, run.to) + 2.4) - 35} className="stroke-accent-foreground" strokeWidth={2.5} markerEnd="url(#side-flow)" /><text x={X(segment.start + segment.length / 2)} y={Y(height(index, segment.start + segment.length / 2) + 2.4) - 60} textAnchor="middle" fontSize={18} direction="rtl" unicodeBidi="plaintext" className="fill-accent-foreground">شیب {fa(slope)}٪ · افت {fa(segment.length * slope / 100)} م</text></>}
        <DrawingDimension x1={X(segment.start)} y1={base + 140} x2={X(end)} y2={base + 140} label={`سازه ${fa(segment.length)} م`} />
      </g>;
    })}
    {hasCorridor(p) && <DrawingDimension x1={X(p.length / 2)} y1={base + 140} x2={X(p.length / 2 + corridorWidth(p))} y2={base + 140} label={`${fa(corridorWidth(p))} م`} offset={40} />}
    <DrawingDimension x1={X(0)} y1={base + 205} x2={X(length)} y2={base + 205} label={`طول کل ${fa(length)} متر`} />
    <DrawingDimension x1={80} y1={base} x2={80} y2={Y(p.columnHeight)} label={`زیر گاتر ${fa(p.columnHeight)} م`} />
    <DrawingDimension x1={X(length) + 60} y1={base} x2={X(length) + 60} y2={Y(p.columnHeight + 2.4)} label={`تا تاج ${fa(p.columnHeight + 2.4)} م`} offset={25} />
    <text x={X(length / 2)} y={base + 50} textAnchor="middle" fontSize={15} className="fill-muted-foreground" direction="rtl" unicodeBidi="plaintext">فونداسیون ۶۰×۶۰×۸۰ سانت · ارتفاع‌ها در انتهای پایین‌دست</text>
  </svg>;
}