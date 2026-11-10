import { useMemo, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer } from '@react-three/drei';
import { BufferGeometry, BufferAttribute, Float32BufferAttribute, Vector3, CylinderGeometry, BoxGeometry, TubeGeometry, CurvePath, QuadraticBezierCurve3, CanvasTexture, RepeatWrapping, SRGBColorSpace, DoubleSide } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { OrbitControls as OrbitType } from 'three-stdlib';
import type { Inputs } from '@/lib/metrage';
import { totalLength, hasCorridor, corridorWidth, gutterRuns } from '@/lib/greenhouse-layout';
import { Button } from '@/components/ui/button';
import { RotateCcw, Layers, Orbit} from 'lucide-react';

type Palette = { sky: string; ground: string; steel: string; cover: string; light: string; leaf: string; block: string; concrete: string };
const fa = (n: number) => new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(n);
// Last-resort colour when a theme token cannot be read at all; never a design colour of its own.
const FALLBACK = 'rgb(128,128,128)';
function cssColor(name: string, ctx: CanvasRenderingContext2D) {
  const token = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!token) return FALLBACK;
  ctx.fillStyle = token;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r},${g},${b})`;
}
// Lighten (k>1) or darken (k<1) an "rgb(r,g,b)" string, clamped to the display range.
const shade = (rgb: string | undefined, k: number) => {
  const parts = rgb?.match(/\d+/g)?.map(Number) ?? [];
  if (parts.length < 3) return FALLBACK;
  return `rgb(${parts.slice(0, 3).map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')})`;
};
function arch(x: number, width: number, height: number, z: number) {
  const curve = new CurvePath<Vector3>();
  curve.add(new QuadraticBezierCurve3(new Vector3(x, height, z), new Vector3(x + width * .02, height + 1.2, z), new Vector3(x + width / 2, height + 2.4, z)));
  curve.add(new QuadraticBezierCurve3(new Vector3(x + width / 2, height + 2.4, z), new Vector3(x + width * .98, height + 1.2, z), new Vector3(x + width, height, z)));
  return curve;
}
function buildModel(p: Inputs, slope: number) {
  const pieces: BufferGeometry[] = [];
  const roofs: BufferGeometry[] = [];
  const W = p.width * p.spans, L = totalLength(p);
  // Masonry: 1 m perimeter block wall (20 cm thick) and a concrete pad footing under every column.
  const walls: BufferGeometry[] = [], footings: BufferGeometry[] = [];
  const WALL_H = 1, WALL_T = .2, FOOT = .6;
  const box = (out: BufferGeometry[], w: number, hgt: number, d: number, x: number, y: number, z: number) => { const g = new BoxGeometry(w, hgt, d); g.translate(x, y, z); out.push(g); };
  // Wall boxes carry UVs in metres so the block coursing keeps its real 40x20 cm scale on every face.
  const wallBox = (out: BufferGeometry[], w: number, hgt: number, d: number, x: number, y: number, z: number) => {
    const g = new BoxGeometry(w, hgt, d);
    const uv = g.getAttribute('uv') as BufferAttribute;
    // Box face order: +X, -X, +Y, -Y, +Z, -Z — each with its own u/v world axes.
    for (const [[su, sv], f] of [[[d, hgt], 0], [[d, hgt], 1], [[w, d], 2], [[w, d], 3], [[w, hgt], 4], [[w, hgt], 5]] as const)
      for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, uv.getX(f * 4 + i) * su, uv.getY(f * 4 + i) * sv);
    uv.needsUpdate = true;
    g.translate(x, y, z); out.push(g);
  };
  const footing = (x: number, z: number) => box(footings, FOOT, .25, FOOT, x, .05, z);
  // Cylinders are oriented between exact endpoints rather than guessed angles.
  // square=true draws an 80x80 box profile (4-sided prism, rotated so faces align).
  const bar = (a: Vector3, b: Vector3, radius = .055, square = false) => {
    const direction = b.clone().sub(a);
    if (direction.length() === 0) return;
    const geo = square ? new CylinderGeometry(.04 * Math.SQRT2, .04 * Math.SQRT2, direction.length(), 4) : new CylinderGeometry(radius, radius, direction.length(), 6);
    if (square) geo.rotateY(Math.PI / 4);
    const axis = new Vector3(0, 1, 0);
    const rotationAxis = axis.clone().cross(direction).normalize();
    if (rotationAxis.length() > 0) {
      // Quaternion avoids Euler ambiguity for rotated corridor framing.
      const q = new Quaternion().setFromUnitVectors(axis, direction.normalize());
      geo.applyQuaternion(q);
    }
    geo.translate(...a.clone().add(b).multiplyScalar(.5).toArray());
    pieces.push(geo);
  };
  // The gutter sits on top of the column heads; arches spring from the gutter's outer wall faces, never through the channel.
  const GUTTER_SEAT = .06, GUTTER_HALF = .22;
  const roofArch = (s: number, base: number, z: number) => arch(s * p.width + GUTTER_HALF, p.width - 2 * GUTTER_HALF, base + GUTTER_SEAT, z);
  for (const run of gutterRuns(p)) {
    const h = (z: number) => p.columnHeight - (slope / 100) * (run.to > run.from ? z - run.start : run.start + run.length - z);
    // Column spacing: Iranian 3 m on every line; Spanish 2.5 m on side lines, 5 m on middle lines.
    const sp = p.structure === 'spanish';
    const stations = (step: number) => {
      const n = Math.max(1, Math.min(100, Math.ceil(run.length / step)));
      return Array.from({ length: n + 1 }, (_, i) => run.start + run.length * i / n);
    };
    const sideZ = stations(sp ? 2.5 : 3), midZ = stations(sp ? 5 : 3);
    const z0 = run.start, z1 = run.start + run.length;
    for (const z of sideZ) {
      for (const s of [0, p.spans]) { bar(new Vector3(s * p.width, 0, z), new Vector3(s * p.width, h(z), z), .07); footing(s * p.width, z); }
      for (let s = 0; s < p.spans; s++) pieces.push(new TubeGeometry(roofArch(s, h(z), z), 24, .05, 5, false));
    }
    for (const z of midZ) for (let s = 1; s < p.spans; s++) { bar(new Vector3(s * p.width, 0, z), new Vector3(s * p.width, h(z), z), .07); footing(s * p.width, z); }
    // Gutters along every column line, with a downpipe at the low end and an end cap at the high end.
    const low = run.to, high = run.from;
    for (let s = 0; s <= p.spans; s++) {
      const x = s * p.width;
      // Gutter: open U channel (bottom + two walls) that collects water, sloped along its run.
      const len = Math.hypot(z1 - z0, h(z1) - h(z0)), tilt = Math.atan2(h(z1) - h(z0), z1 - z0), zm = (z0 + z1) / 2, ym = (h(z0) + h(z1)) / 2;
      for (const [dx, dy, gw, gh] of [[0, GUTTER_SEAT + .015, .4, .03], [-.2, GUTTER_SEAT + .12, .03, .24], [.2, GUTTER_SEAT + .12, .03, .24]] as const) {
        const g = new BoxGeometry(gw, gh, len); g.translate(0, dy, 0); g.rotateX(-tilt); g.translate(x + dx, ym, zm); pieces.push(g);
      }
      bar(new Vector3(x, h(low), low), new Vector3(x, 0, low), .06);
      bar(new Vector3(x - .15, h(high) + .1, high), new Vector3(x + .15, h(high) + .1, high), .05);
    }
    // Gable facade profiles and a tie beam at gutter height, on both ends.
    // Block walls: both long sides of this run and both gable ends.
    wallBox(walls, WALL_T, WALL_H, run.length, -WALL_T / 2 - .05, WALL_H / 2, z0 + run.length / 2);
    wallBox(walls, WALL_T, WALL_H, run.length, W + WALL_T / 2 + .05, WALL_H / 2, z0 + run.length / 2);
    for (const z of [z0, z1]) wallBox(walls, W + 2 * WALL_T + .1, WALL_H, WALL_T, W / 2, WALL_H / 2, z + (z === z0 ? -1 : 1) * (WALL_T / 2 + .05));
    for (const z of [z0, z1]) {
      bar(new Vector3(0, h(z), z), new Vector3(p.width * p.spans, h(z), z), .05);
      for (let s = 0; s < p.spans; s++) {
        const a = roofArch(s, h(z), z);
        // Facade profiles: 2 per span up to 8 m wide, 3 for wider spans (9, 9.6 m).
        const n = p.width <= 8 ? 2 : 3;
        for (let i = 1; i <= n; i++) { const pt = a.getPoint(i / (n + 1)); bar(new Vector3(pt.x, 0, z), pt, .045); }
      }
    }
    // Bracing: X braces in the first and last bays of both side walls and the roof.
    // Bracing in first and last bays only. Each pair is [outer (end) station, inner station].
    // Corner side walls: V whose tip points outward (to the end column). Middle 5 m lines: K brace.
    const BRACE_DROP = .4; // V tip and K horizontal profile sit 0.4 m below gutter height
    const ends = (zs: number[]) => [[zs[0], zs[1]], [zs[zs.length - 1], zs[zs.length - 2]]];
    for (const [zo, zi] of ends(sideZ)) {
      if (zo === undefined || zi === undefined) continue;
      for (const s of [0, p.spans]) {
        // Tip on the end column, 0.4 m below gutter height: one arm horizontal (2.5 m) to the next column, the other down to the ground.
        const x = s * p.width, tip = new Vector3(x, h(zo) - BRACE_DROP, zo);
        bar(tip, new Vector3(x, h(zi) - BRACE_DROP, zi), .035);
        bar(tip, new Vector3(x, 0, zi), .035);
      }
    }
    const K_DROP = 1.5; // where each brace meets the column, below gutter height (assumed)
    for (const [zo, zi] of ends(midZ)) {
      if (zo === undefined || zi === undefined) continue;
      const dir = Math.sign(zi - zo);
      for (let s = 1; s < p.spans; s++) {
        const x = s * p.width;
        // 5 m horizontal profile 0.4 m below the gutter, plus two braces from 1 m in from each end down to the main columns.
        bar(new Vector3(x, h(zo) - BRACE_DROP, zo), new Vector3(x, h(zi) - BRACE_DROP, zi), .035);
        const a = zo + dir, b = zi - dir;
        bar(new Vector3(x, h(a) - BRACE_DROP, a), new Vector3(x, h(zo) - K_DROP, zo), .03);
        bar(new Vector3(x, h(b) - BRACE_DROP, b), new Vector3(x, h(zi) - K_DROP, zi), .03);
      }
    }
    for (let s = 0; s < p.spans; s++) {
      const a = roofArch(s, h(run.start), run.start).getPoints(32);
      const b = roofArch(s, h(run.start + run.length), run.start + run.length).getPoints(32);
      const verts: number[] = [];
      for (let i = 0; i < a.length - 1; i++) for (const v of [a[i], b[i], a[i + 1], b[i], b[i + 1], a[i + 1]]) if (v) verts.push(v.x, v.y, v.z);
      const roof = new BufferGeometry(); roof.setAttribute('position', new Float32BufferAttribute(verts, 3)); roof.computeVertexNormals(); roofs.push(roof);
      for (const t of [.2, .5, .8]) bar(roofArch(s, h(run.start), run.start).getPoint(t), roofArch(s, h(run.start + run.length), run.start + run.length).getPoint(t), .035);
    }
  }
  const frames = mergeGeometries(pieces);
  const cover = mergeGeometries(roofs);
  const wall = mergeGeometries(walls), foot = mergeGeometries(footings);
  [...pieces, ...roofs, ...walls, ...footings].forEach(g => g.dispose());
  return { frames, cover, wall, foot, W, L };
}

import { Quaternion, PerspectiveCamera } from 'three';
function Scene({ p, slope, palette: raw, shell, rotate, controls, view }: { p: Inputs; slope: number; palette: Palette; shell: boolean; rotate: boolean; controls: React.RefObject<OrbitType | null>; view: number }) {
  // A palette entry can be missing (e.g. state kept from an earlier module version), so every entry falls back to a sibling token instead of crashing the scene.
  const palette = useMemo<Palette>(() => ({
    sky: raw.sky || raw.cover || FALLBACK,
    ground: raw.ground || raw.leaf || FALLBACK,
    steel: raw.steel || FALLBACK,
    cover: raw.cover || raw.sky || FALLBACK,
    light: raw.light || FALLBACK,
    leaf: raw.leaf || raw.ground || FALLBACK,
    block: raw.block || raw.ground || FALLBACK,
    concrete: raw.concrete || raw.block || raw.ground || FALLBACK,
  }), [raw]);
  const model = useMemo(() => buildModel(p, slope), [p, slope]);
  const { camera, gl, size } = useThree();
  const extent = Math.max(model.W, model.L, 15);
  useEffect(() => {
    const aspect = camera instanceof PerspectiveCamera ? camera.aspect : 1;
    const distance = extent * Math.max(1.7, 1.35 / aspect);
    camera.position.set(distance * .7, distance * .58, distance * .85);
    controls.current?.target.set(0, p.columnHeight / 2, 0);
    controls.current?.update();
  }, [camera, controls, extent, p.columnHeight, view, size.width, size.height]);
  useEffect(() => () => { model.frames?.dispose(); model.cover?.dispose(); model.wall?.dispose(); model.foot?.dispose(); }, [model]);
  useFrame(() => { gl.domElement.parentElement?.setAttribute('data-scene-ready', 'true'); });
  const texture = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = palette.ground; ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = palette.leaf;
      for (let i = 0; i < 1100; i++) { ctx.globalAlpha = .06 + (i % 5) * .025; ctx.fillRect((i * 37) % 128, (i * 61) % 128, 2, 2); }
    }
    const tex = new CanvasTexture(c); tex.wrapS = tex.wrapT = RepeatWrapping; tex.repeat.set(25, 25); tex.colorSpace = SRGBColorSpace; return tex;
  }, [palette]);
  useEffect(() => () => texture.dispose(), [texture]);
  // Block coursing texture: 40x20 cm blocks with mortar joints and a light/shade play on every block face.
  const blockTex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      // Mortar bed: clearly darker than the block faces so the joints read as shadow lines.
      ctx.fillStyle = shade(palette.concrete, .55); ctx.fillRect(0, 0, 256, 128);
      const BW = 128, BH = 64; // one tile = 2 blocks x 2 courses = 0.8 m x 0.4 m
      const tones = [1.06, .97, 1.12, .92];
      for (let r = 0; r < 2; r++) for (let i = -1; i < 2; i++) {
        const x = i * BW + (r ? BW / 2 : 0) + 3, y = r * BH + 3, w = BW - 6, h = BH - 6;
        const t = tones[(r * 2 + i + 4) % tones.length] ?? 1;
        // Face gradient: bright at the top edge, falling into shadow at the bottom.
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, shade(palette.block, 1.22 * t));
        g.addColorStop(.4, shade(palette.block, 1.05 * t));
        g.addColorStop(1, shade(palette.block, .74 * t));
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
        // Crisp highlight and shadow edges give the coursing its relief.
        ctx.fillStyle = 'rgba(255,255,255,.42)'; ctx.fillRect(x, y, w, 3);
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, y, 3, h);
        ctx.fillStyle = 'rgba(0,0,0,.26)'; ctx.fillRect(x, y + h - 3, w, 3);
        ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(x + w - 3, y, 3, h);
      }
      // Fine speckle so the surface is not flat.
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.10)';
        ctx.fillRect((i * 97) % 256, (i * 53) % 128, 2, 2);
      }
    }
    const tex = new CanvasTexture(c);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    // UVs are metres, so one tile covers exactly 0.8 m x 0.4 m of wall.
    tex.repeat.set(1 / .8, 1 / .4);
    tex.anisotropy = gl.capabilities.getMaxAnisotropy();
    tex.colorSpace = SRGBColorSpace; return tex;
  }, [palette, gl]);
  useEffect(() => () => blockTex.dispose(), [blockTex]);
  return <>
    <color attach="background" args={[palette.sky]} />
    <ambientLight intensity={.8} />
    <directionalLight position={[20, 45, 20]} intensity={2.4} color={palette.light} />
    <Environment resolution={64}><Lightformer intensity={2} position={[0, 20, 0]} scale={[40, 40, 1]} color={palette.light} /><Lightformer intensity={1.5} position={[-25, 10, 0]} rotation-y={Math.PI / 2} scale={[30, 20, 1]} color={palette.cover} /></Environment>
    <mesh rotation-x={-Math.PI / 2} position={[0, -.12, 0]}><planeGeometry args={[extent * 8, extent * 8]} /><meshStandardMaterial map={texture} roughness={1} /></mesh>
    <group position={[-model.W / 2, 0, -model.L / 2]}>
      {model.frames && <mesh geometry={model.frames}><meshStandardMaterial color={palette.steel} metalness={.78} roughness={.32} /></mesh>}
      {model.wall && <mesh geometry={model.wall}><meshStandardMaterial map={blockTex} roughness={.95} /></mesh>}
      {model.foot && <mesh geometry={model.foot}><meshStandardMaterial color={shade(palette.concrete, .34)} roughness={.95} /></mesh>}
      {shell && model.cover && <mesh geometry={model.cover}><meshStandardMaterial color={palette.cover} transparent opacity={.2} side={DoubleSide} depthWrite={false} roughness={.22} metalness={.12} /></mesh>}
      {hasCorridor(p) && <mesh position={[model.W / 2, -.03, p.length / 2 + corridorWidth(p) / 2]}><boxGeometry args={[model.W, .08, corridorWidth(p)]} /><meshStandardMaterial color={palette.cover} roughness={.7} /></mesh>}
    </group>
    <OrbitControls ref={controls} makeDefault autoRotate={rotate} autoRotateSpeed={.7} minDistance={extent * .25} maxDistance={extent * 3} maxPolarAngle={Math.PI / 2 - .02} enableDamping />
  </>;
}
export default function GreenhouseModel({ p, slope }: { p: Inputs; slope: number }) {
  const [palette, setPalette] = useState<Palette>();
  const [shell, setShell] = useState(p.covering), [rotate, setRotate] = useState(false), [view, setView] = useState(0);
  const controls = useRef<OrbitType>(null);
  useEffect(() => setShell(p.covering), [p.covering]);
  useEffect(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (ctx) setPalette({ sky: cssColor('--scene-sky', ctx), ground: cssColor('--scene-ground', ctx), steel: cssColor('--scene-steel', ctx), cover: cssColor('--scene-cover', ctx), light: cssColor('--scene-light', ctx), leaf: cssColor('--scene-leaf', ctx), block: cssColor('--scene-block', ctx), concrete: cssColor('--scene-concrete', ctx) });
  }, []);
  return <div className="relative w-full" dir="rtl">
    <div className="flex flex-wrap items-center gap-2 px-3 py-3">
      <span className="me-auto text-sm font-bold text-primary">گلخانه · نمای سه‌بعدی اولیه</span>
      <Button size="sm" variant={shell ? 'default' : 'outline'} onClick={() => setShell(!shell)} aria-pressed={shell}><Layers className="size-4" />پوشش</Button>
      <Button size="icon" variant={rotate ? 'default' : 'outline'} title="چرخش خودکار" aria-label="چرخش خودکار" aria-pressed={rotate} onClick={() => setRotate(!rotate)}><Orbit className="size-4" /></Button>
      <Button size="icon" variant="outline" title="بازگشت به نمای اولیه" aria-label="بازگشت به نمای اولیه" onClick={() => setView(view + 1)}><RotateCcw className="size-4" /></Button>
    </div>
    <div className="h-[520px] w-full sm:h-[620px]" aria-label="مدل سه‌بعدی گلخانه">
      {palette && <Canvas dpr={[1, 1.5]} camera={{ fov: 38, near: .1, far: 10000 }} gl={{ antialias: true }}><Scene p={p} slope={slope} palette={palette} shell={shell} rotate={rotate} controls={controls} view={view} /></Canvas>}
    </div>
    <div className="flex flex-wrap gap-4 border-t border-border px-3 py-2 text-xs font-semibold text-primary"><span>عرض کل {fa(p.width * p.spans)} متر</span><span>طول کل {fa(totalLength(p))} متر</span><span>ارتفاع تاج {fa(p.columnHeight + 2.4)} متر</span></div>
    <p className="px-3 py-3 text-xs text-muted-foreground">نمونه نمایشی؛ جزئیات اجرایی اتصالات، پنجره و کوریدور هنوز در این مدل کامل نشده‌اند.</p>
  </div>;
}
