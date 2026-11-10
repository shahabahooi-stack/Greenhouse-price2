import { useEffect, useMemo, useState } from "react";
import type { Inputs } from "@/lib/metrage";
import {
  corridorWidth,
  DEFAULT_GUTTER_SLOPE,
  gutterRuns,
  hasCorridor,
  totalLength,
} from "@/lib/greenhouse-layout";
import { normalizeNumber } from "@/lib/numeric-input";
import {
  emptyProjectLocation,
  projectLocationSchema,
  utmPolygonCentroid,
  utmToWgs84,
  type ProjectLocation,
} from "@/lib/site-location";
import { DrawingDimension } from "./DrawingDimension";
import { supabase } from "@/integrations/supabase/client";

type Pt = { e: number; n: number };
const fa = (n: number, d = 1) =>
  new Intl.NumberFormat("fa-IR", { maximumFractionDigits: d }).format(n);

const DEFAULT: Pt[] = [
  { e: 512300, n: 3950200 },
  { e: 512380, n: 3950210 },
  { e: 512390, n: 3950140 },
  { e: 512310, n: 3950120 },
];

function polyArea(p: Pt[]) {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!,
      b = p[(i + 1) % p.length]!;
    s += a.e * b.n - b.e * a.n;
  }
  return Math.abs(s) / 2;
}
function inside(x: number, y: number, p: Pt[]) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]!,
      b = p[j]!;
    if (a.n > y !== b.n > y && x < ((b.e - a.e) * (y - a.n)) / (b.n - a.n) + a.e) c = !c;
  }
  return c;
}

export function SitePlan({
  p,
  svgOnly = false,
  gutterSlope: sharedGutterSlope,
  onGutterSlopeChange,
  projectLocation,
  onProjectLocationChange,
  locationError,
}: {
  p: Inputs;
  svgOnly?: boolean;
  gutterSlope?: number;
  onGutterSlopeChange?: (slope: number) => void;
  projectLocation?: ProjectLocation | null;
  onProjectLocationChange?: (location: ProjectLocation) => void;
  locationError?: string;
}) {
  const [pts, setPts] = useState<Pt[]>(DEFAULT);
  const [rot, setRot] = useState(0);
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [zone, setZone] = useState("39");
  const [hemisphere, setHemisphere] = useState<"north" | "south">("north");
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [locationMessageIsError, setLocationMessageIsError] = useState(false);
  const [localGSlope, setLocalGSlope] = useState(DEFAULT_GUTTER_SLOPE);
  const gSlope = sharedGutterSlope ?? localGSlope;
  const setGSlope = onGutterSlopeChange ?? setLocalGSlope;

  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("site-plan") || "null");
      if (v) {
        if (Array.isArray(v.pts)) setPts(v.pts);
        setRot(v.rot ?? 0);
        setDx(v.dx ?? 0);
        setDy(v.dy ?? 0);
        setZone(v.zone ?? "39");
        setLocalGSlope(v.gSlope ?? DEFAULT_GUTTER_SLOPE);
      }
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded && !svgOnly)
      localStorage.setItem("site-plan", JSON.stringify({ pts, rot, dx, dy, zone, gSlope }));
  }, [loaded, svgOnly, pts, rot, dx, dy, zone, gSlope]);
  const valid = pts.length >= 3 && pts.every((q) => Number.isFinite(q.e) && Number.isFinite(q.n));
  const W = p.spans * p.width,
    L = totalLength(p);

  const g = useMemo(() => {
    if (!valid) return null;
    const cx = pts.reduce((s, q) => s + q.e, 0) / pts.length + dx;
    const cy = pts.reduce((s, q) => s + q.n, 0) / pts.length + dy;
    const r = (rot * Math.PI) / 180;
    const corners = [
      [-W / 2, -L / 2],
      [W / 2, -L / 2],
      [W / 2, L / 2],
      [-W / 2, L / 2],
    ].map(([x, y]) => ({
      e: cx + x! * Math.cos(r) - y! * Math.sin(r),
      n: cy + x! * Math.sin(r) + y! * Math.cos(r),
    }));
    const all = [...pts, ...corners];
    const minE = Math.min(...all.map((q) => q.e)),
      maxE = Math.max(...all.map((q) => q.e));
    const minN = Math.min(...all.map((q) => q.n)),
      maxN = Math.max(...all.map((q) => q.n));
    const fits = corners.every((c) => inside(c.e, c.n, pts));
    const landW = maxE - minE,
      landL = maxN - minN;
    return { corners, minE, maxE, minN, maxN, fits, cx, cy, r, landW, landL };
  }, [pts, rot, dx, dy, W, L, valid]);

  const upd = (i: number, k: keyof Pt, v: string) =>
    setPts(pts.map((q, j) => (j === i ? { ...q, [k]: Number(v) } : q)));

  const lookupProjectLocation = async () => {
    if (!valid) {
      setLocationMessage("برای مکان‌یابی حداقل سه نقطهٔ معتبر UTM وارد کنید.");
      setLocationMessageIsError(true);
      return;
    }
    const zoneNumber = Number(normalizeNumber(zone).trim());
    if (!Number.isInteger(zoneNumber) || zoneNumber < 1 || zoneNumber > 60) {
      setLocationMessage("زون UTM باید عدد صحیحی بین ۱ تا ۶۰ باشد.");
      setLocationMessageIsError(true);
      return;
    }
    setLocationBusy(true);
    setLocationMessage("");
    setLocationMessageIsError(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("برای مکان‌یابی باید دوباره وارد سامانه شوید.");
      const center = utmPolygonCentroid(pts);
      const coordinates = utmToWgs84(center, zoneNumber, hemisphere);
      const response = await fetch("/api/project-location", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(coordinates),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const errorMessage =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : `سرویس مکان‌یابی پاسخ ${response.status} داد.`;
        throw new Error(errorMessage);
      }
      const location = projectLocationSchema.parse(payload);
      onProjectLocationChange?.(location);
      setLocationMessage(
        location.village
          ? "کشور، استان، شهر و روستا دریافت شد؛ در صورت نیاز قابل ویرایش‌اند."
          : "نام روستا در پاسخ نقشه نبود و می‌توانید دستی واردش کنید.",
      );
      setLocationMessageIsError(false);
    } catch (cause) {
      console.error("Unable to resolve UTM project location.", cause);
      setLocationMessage(
        cause instanceof Error
          ? cause.message
          : "دریافت محدودهٔ پروژه انجام نشد؛ مختصات و اتصال اینترنت را بررسی کنید.",
      );
      setLocationMessageIsError(true);
    } finally {
      setLocationBusy(false);
    }
  };

  let svg = null;
  if (g) {
    const span = Math.max(g.maxE - g.minE, g.maxN - g.minN) || 1;
    const pad = span * 0.22,
      fs = span * 0.028;
    const X = (e: number) => e - g.minE + pad;
    const Y = (n: number) => g.maxN - n + pad;
    const vw = g.maxE - g.minE + pad * 2,
      vh = g.maxN - g.minN + pad * 2;
    const poly = (a: Pt[]) => a.map((q) => `${X(q.e)},${Y(q.n)}`).join(" ");
    const point = (x: number, y: number) => ({
      e: g.cx + x * Math.cos(g.r) - y * Math.sin(g.r),
      n: g.cy + x * Math.sin(g.r) + y * Math.cos(g.r),
    });
    const corridorCorners = [
      point(-W / 2, -corridorWidth(p) / 2),
      point(W / 2, -corridorWidth(p) / 2),
      point(W / 2, corridorWidth(p) / 2),
      point(-W / 2, corridorWidth(p) / 2),
    ];
    // span lines inside greenhouse
    const lines = [];
    for (let s = 1; s < p.spans; s++) {
      const x = -W / 2 + s * p.width;
      const a = {
        e: g.cx + x * Math.cos(g.r) - (-L / 2) * Math.sin(g.r),
        n: g.cy + x * Math.sin(g.r) + (-L / 2) * Math.cos(g.r),
      };
      const b = {
        e: g.cx + x * Math.cos(g.r) - (L / 2) * Math.sin(g.r),
        n: g.cy + x * Math.sin(g.r) + (L / 2) * Math.cos(g.r),
      };
      lines.push(
        <line
          key={s}
          x1={X(a.e)}
          y1={Y(a.n)}
          x2={X(b.e)}
          y2={Y(b.n)}
          className="stroke-primary"
          strokeWidth={span * 0.003}
          strokeDasharray={`${span * 0.01} ${span * 0.008}`}
        />,
      );
    }
    svg = (
      <svg
        viewBox={`0 0 ${vw} ${vh}`}
        className="w-full rounded-xl bg-muted/40"
        style={{ maxHeight: 620 }}
      >
        <polygon
          points={poly(pts)}
          className="fill-secondary stroke-foreground"
          strokeWidth={span * 0.004}
        />
        {pts.map((q, i) => {
          const b = pts[(i + 1) % pts.length]!;
          const d = Math.hypot(b.e - q.e, b.n - q.n);
          return (
            <g key={i}>
              <circle cx={X(q.e)} cy={Y(q.n)} r={span * 0.01} className="fill-foreground" />
              <text
                x={X(q.e)}
                y={Y(q.n) - fs * 0.8}
                fontSize={fs}
                textAnchor="middle"
                className="fill-foreground font-bold"
              >
                {fa(i + 1, 0)}
              </text>
              <text
                x={X((q.e + b.e) / 2)}
                y={Y((q.n + b.n) / 2)}
                fontSize={fs * 0.85}
                textAnchor="middle"
                className="fill-muted-foreground"
                direction="rtl"
                unicodeBidi="plaintext"
              >
                {fa(d)} م
              </text>
            </g>
          );
        })}
        <polygon
          points={poly(g.corners)}
          className={
            g.fits ? "fill-primary/30 stroke-primary" : "fill-destructive/30 stroke-destructive"
          }
          strokeWidth={span * 0.005}
        />
        {lines}
        {hasCorridor(p) && (
          <g data-testid="site-corridor">
            <polygon
              points={poly(corridorCorners)}
              className="fill-accent stroke-accent-foreground"
              strokeWidth={span * 0.003}
            />
            <text
              x={X(g.cx)}
              y={Y(g.cy)}
              fontSize={fs * 0.85}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-accent-foreground font-bold"
              direction="rtl"
              unicodeBidi="plaintext"
              transform={`rotate(${-rot} ${X(g.cx)} ${Y(g.cy)})`}
            >
              کوریدور {fa(corridorWidth(p))} م
            </text>
            {[-1, 1].map((sign) => {
              const center = point(0, sign * (corridorWidth(p) / 2 + p.length / 4));
              return (
                <text
                  key={sign}
                  x={X(center.e)}
                  y={Y(center.n)}
                  fontSize={fs}
                  textAnchor="middle"
                  className="fill-foreground font-bold"
                  direction="rtl"
                  unicodeBidi="plaintext"
                  transform={`rotate(${-rot} ${X(center.e)} ${Y(center.n)})`}
                >
                  سازه {fa(W)}×{fa(p.length / 2)}
                </text>
              );
            })}
          </g>
        )}
        {hasCorridor(p) && (
          <g data-testid="site-length-dimensions">
            {gutterRuns(p).map((run, index) => {
              const a = point(-W / 2 - span * 0.035, run.start - L / 2),
                b = point(-W / 2 - span * 0.035, run.start + run.length - L / 2);
              return (
                <DrawingDimension
                  key={index}
                  x1={X(a.e)}
                  y1={Y(a.n)}
                  x2={X(b.e)}
                  y2={Y(b.n)}
                  label={`سازه ${fa(run.length)} م`}
                  fontSize={fs * 0.85}
                  offset={-fs * 0.8}
                />
              );
            })}
            {(() => {
              const a = point(-W / 2 - span * 0.035, -corridorWidth(p) / 2),
                b = point(-W / 2 - span * 0.035, corridorWidth(p) / 2);
              const c = point(-W / 2 - span * 0.13, -L / 2),
                d = point(-W / 2 - span * 0.13, L / 2);
              return (
                <>
                  <DrawingDimension
                    x1={X(a.e)}
                    y1={Y(a.n)}
                    x2={X(b.e)}
                    y2={Y(b.n)}
                    label={`${fa(corridorWidth(p))} م`}
                    fontSize={fs * 0.8}
                    offset={-fs * 0.8}
                  />
                  <DrawingDimension
                    x1={X(c.e)}
                    y1={Y(c.n)}
                    x2={X(d.e)}
                    y2={Y(d.n)}
                    label={`طول کل ${fa(L)} م`}
                    fontSize={fs}
                    offset={-fs}
                  />
                </>
              );
            })()}
          </g>
        )}
        {/* land overall dimensions: width (E-W) bottom, length (N-S) left */}
        <line
          x1={X(g.minE)}
          y1={vh - pad * 0.35}
          x2={X(g.maxE)}
          y2={vh - pad * 0.35}
          className="stroke-primary"
          strokeWidth={span * 0.003}
        />
        <text
          x={X((g.minE + g.maxE) / 2)}
          y={vh - pad * 0.35 + fs * 1.3}
          fontSize={fs}
          textAnchor="middle"
          className="fill-primary font-bold"
          direction="rtl"
          unicodeBidi="plaintext"
        >
          عرض زمین {fa(g.landW)} م
        </text>
        <line
          x1={pad * 0.35}
          y1={Y(g.minN)}
          x2={pad * 0.35}
          y2={Y(g.maxN)}
          className="stroke-primary"
          strokeWidth={span * 0.003}
        />
        <text
          x={pad * 0.35 - fs * 0.5}
          y={Y((g.minN + g.maxN) / 2)}
          fontSize={fs}
          textAnchor="middle"
          className="fill-primary font-bold"
          direction="rtl"
          unicodeBidi="plaintext"
          transform={`rotate(-90 ${pad * 0.35 - fs * 0.5} ${Y((g.minN + g.maxN) / 2)})`}
        >
          طول زمین {fa(g.landL)} م
        </text>
        {/* greenhouse slope arrow along its length axis */}
        {gSlope !== 0 &&
          gutterRuns(p).map((run, index) => {
            const off = W / 2 + span * 0.045;
            const from = !hasCorridor(p) && gSlope < 0 ? run.to : run.from;
            const to = !hasCorridor(p) && gSlope < 0 ? run.from : run.to;
            const a = point(off, from - L / 2),
              b = point(off, to - L / 2);
            const m = point(off + fs * 1.3, run.start + run.length / 2 - L / 2);
            const deg = -90 - rot;
            const readable = deg < -90 ? deg + 180 : deg;
            return (
              <g key={index} data-testid={`site-slope-${index}`}>
                <line
                  x1={X(a.e)}
                  y1={Y(a.n)}
                  x2={X(b.e)}
                  y2={Y(b.n)}
                  className="stroke-accent-foreground"
                  strokeWidth={span * 0.006}
                  markerEnd="url(#arr)"
                />
                <text
                  x={X(m.e)}
                  y={Y(m.n)}
                  fontSize={fs * 0.85}
                  textAnchor="middle"
                  className="fill-accent-foreground font-bold"
                  direction="rtl"
                  unicodeBidi="plaintext"
                  transform={`rotate(${readable} ${X(m.e)} ${Y(m.n)})`}
                >
                  شیب گلخانه {fa(Math.abs(gSlope))}٪
                </text>
              </g>
            );
          })}
        <defs>
          <marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0 0 L6 3 L0 6Z" className="fill-accent-foreground" />
          </marker>
        </defs>
        {!hasCorridor(p) && (
          <text
            x={X(g.cx)}
            y={Y(g.cy)}
            fontSize={fs}
            textAnchor="middle"
            className="fill-foreground font-bold"
            direction="rtl"
            unicodeBidi="plaintext"
          >
            گلخانه {fa(W)}×{fa(L)}
          </text>
        )}
        {/* north arrow */}
        <g transform={`translate(${vw - pad * 0.6} ${pad * 0.9})`}>
          <path
            d={`M0 ${-fs * 1.6} L${fs * 0.6} 0 L0 ${-fs * 0.5} L${-fs * 0.6} 0Z`}
            className="fill-foreground"
          />
          <text
            y={fs * 1.1}
            fontSize={fs}
            textAnchor="middle"
            className="fill-foreground font-bold"
          >
            N
          </text>
        </g>
      </svg>
    );
  }

  const inp =
    "w-full rounded-lg border border-input bg-background px-2 py-1.5 text-sm tabular-nums";
  if (svgOnly) return svg;
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-4 shadow-sm">
        <h3 className="mb-1 font-display font-bold">جانمایی گلخانه در زمین (پلان بالا)</h3>
        <p className="mb-3 text-xs text-muted-foreground">
          مختصات UTM گوشه‌های زمین را به ترتیب دور زمین وارد کنید (به متر).
        </p>
        <label className="mb-3 flex items-center gap-2 text-sm">
          زون UTM
          <input
            className={inp + " max-w-20"}
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            dir="ltr"
          />
        </label>
        <label className="mb-3 flex items-center gap-2 text-sm">
          نیم‌کره
          <select
            className={inp + " max-w-36"}
            value={hemisphere}
            onChange={(e) => setHemisphere(e.target.value as "north" | "south")}
          >
            <option value="north">شمالی</option>
            <option value="south">جنوبی</option>
          </select>
        </label>
        <div className="space-y-2">
          <div className="grid grid-cols-[2rem_1fr_1fr_2rem] gap-2 text-xs text-muted-foreground">
            <span>#</span>
            <span>X (Easting)</span>
            <span>Y (Northing)</span>
            <span />
          </div>
          {pts.map((q, i) => (
            <div key={i} className="grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2">
              <span className="text-sm font-bold">{fa(i + 1, 0)}</span>
              <input
                dir="ltr"
                type="number"
                className={inp}
                value={q.e}
                onChange={(e) => upd(i, "e", e.target.value)}
              />
              <input
                dir="ltr"
                type="number"
                className={inp}
                value={q.n}
                onChange={(e) => upd(i, "n", e.target.value)}
              />
              <button
                disabled={pts.length <= 3}
                onClick={() => setPts(pts.filter((_, j) => j !== i))}
                className="text-destructive disabled:opacity-30"
              >
                ✕
              </button>
            </div>
          ))}
          <button
            onClick={() => {
              const l = pts[pts.length - 1]!;
              setPts([...pts, { e: l.e + 10, n: l.n }]);
            }}
            className="rounded-full bg-secondary px-4 py-1.5 text-sm font-semibold"
          >
            + افزودن نقطه
          </button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="text-sm">
            چرخش گلخانه: {fa(rot, 0)}°
            <input
              type="range"
              min={-90}
              max={90}
              value={rot}
              onChange={(e) => setRot(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </label>
          <label className="text-sm">
            جابجایی شرقی/غربی (م)
            <input
              type="number"
              className={inp}
              value={dx}
              onChange={(e) => setDx(Number(e.target.value))}
            />
          </label>
          <label className="text-sm">
            جابجایی شمالی/جنوبی (م)
            <input
              type="number"
              className={inp}
              value={dy}
              onChange={(e) => setDy(Number(e.target.value))}
            />
          </label>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            شیب گلخانه (٪)
            <input
              type="number"
              step="0.1"
              className={inp}
              value={gSlope}
              onChange={(e) => setGSlope(Number(e.target.value))}
            />
          </label>
          <p className="self-end text-xs text-muted-foreground">
            {hasCorridor(p)
              ? "هر دو سازه به‌سمت کوریدور · اختلاف تراز هر سازه"
              : "در جهت طول گلخانه · اختلاف تراز دو سر"}
            : {fa((Math.abs(gSlope) * p.length) / (hasCorridor(p) ? 2 : 1) / 100, 2)} متر
          </p>
        </div>
        <div className="mt-4 space-y-2 border-t border-border pt-4">
          <p className="text-sm font-semibold">محدودهٔ پروژه از UTM</p>
          <p className="text-xs text-muted-foreground">
            فقط مرکز زمین برای دریافت چهار مشخصهٔ محدوده ارسال می‌شود. نتیجه را می‌توانید در همین‌جا
            اصلاح کنید.
          </p>
          <button
            type="button"
            disabled={locationBusy || !valid}
            onClick={() => void lookupProjectLocation()}
            className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            {locationBusy ? "در حال دریافت محدوده…" : "یافتن محدوده از UTM"}
          </button>
          <div className="grid gap-3 rounded-lg bg-secondary p-3 sm:grid-cols-2">
            {(
              [
                ["country", "کشور"],
                ["province", "استان"],
                ["city", "شهر"],
                ["village", "روستا"],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="space-y-1 text-sm">
                <span>{label}</span>
                <input
                  className={inp}
                  value={projectLocation?.[field] ?? emptyProjectLocation[field]}
                  onChange={(event) => {
                    if (!onProjectLocationChange) return;
                    onProjectLocationChange({
                      ...(projectLocation ?? emptyProjectLocation),
                      [field]: event.target.value,
                      source: "manual",
                    });
                  }}
                  placeholder={`${label} را وارد کنید`}
                />
              </label>
            ))}
          </div>
          {locationError && (
            <p className="text-xs text-destructive" role="alert">
              {locationError}
            </p>
          )}
          {locationMessage && (
            <p
              className={`text-xs ${locationMessageIsError ? "text-destructive" : "text-muted-foreground"}`}
              role={locationMessageIsError ? "alert" : "status"}
            >
              {locationMessage}
            </p>
          )}
          <p className="text-xs text-muted-foreground">نقشه: OpenStreetMap</p>
        </div>
      </div>
      <div className="rounded-2xl border bg-card p-4 shadow-sm">
        {svg ?? <p className="text-sm text-destructive">حداقل ۳ نقطه معتبر وارد کنید.</p>}
        {g && (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span>
              ابعاد زمین:{" "}
              <b>
                {fa(g.landW)} × {fa(g.landL)} م
              </b>
            </span>
            <span>
              مساحت زمین: <b>{fa(polyArea(pts), 0)} م²</b>
            </span>
            <span>
              مساحت گلخانه: <b>{fa(W * L, 0)} م²</b>
            </span>
            {hasCorridor(p) && (
              <span>
                طول کل با کوریدور: <b>{fa(L)} م</b> · دو نیمهٔ {fa(p.length / 2)} متری
              </span>
            )}
            {gSlope !== 0 && (
              <span>
                شیب گلخانه: <b>{fa(Math.abs(gSlope))}٪</b> در جهت طول
              </span>
            )}
            <span>
              اشغال: <b>{fa((W * L * 100) / (polyArea(pts) || 1))}٪</b>
            </span>
            <span
              className={g.fits ? "text-primary font-semibold" : "text-destructive font-semibold"}
            >
              {g.fits
                ? "✓ گلخانه داخل زمین جا می‌شود"
                : "✕ گلخانه از زمین بیرون زده — جابجا یا بچرخانید"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
