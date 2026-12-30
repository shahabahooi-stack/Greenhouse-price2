// Greenhouse bill-of-materials engine, ported from the original "Metrage-Yar" file.
import { hasCorridor, totalLength } from './greenhouse-layout';
export type Structure = "spanish" | "iranian";
export type SpanWidth = 8 | 9 | 9.6;
export type CoveringMaterial = "plastic-roof-polycarbonate-walls" | "plastic-roof-and-walls";

export interface Inputs {
  spans: number;
  width: number;
  length: number;
  columnHeight: number; // 2.5..5
  structure: Structure;
  covering: boolean;
  coveringMaterial?: CoveringMaterial;
  plasticTube: boolean;
  skylight: boolean;
  skylightSpans: number; // how many spans get a skylight
  skylightButterfly: boolean;
  reverseCorridor?: boolean;
  corridorWidth?: number;
}

export interface Piece {
  length: number; // طول هر قطعه در محاسبه (متر)
  count: number;
}

export interface Item {
  id: string;
  group: "سازه" | "کمان" | "بادبند" | "پوشش و دیوار" | "ناودان" | "فونداسیون" | "پنجره سقفی";
  title: string;
  detail: string;
  unit: string;
  qty: number;
  pieces?: Piece[];
}

const fa = (n: number, d = 1) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: d }).format(n);

export function computeBOM(p: Inputs): Item[] {
  if (hasCorridor(p)) return computeBOM({ ...p, length: p.length / 2, reverseCorridor: false }).map(item => ({ ...item, qty: item.qty * 2, ...(item.pieces ? { pieces: item.pieces.map(piece => ({ ...piece, count: piece.count * 2 })) } : {}), detail: `${item.detail} · مجموع دو سازهٔ ${fa(p.length / 2)} متری` }));
  const n = Math.max(1, Math.floor(p.spans));
  const W = p.width;
  const L = Math.max(1, p.length);
  const H = p.columnHeight;
  const sp = p.structure === "spanish";

  // Columns
  const sideSpacing = sp ? 2.5 : 3;
  const midSpacing = sp ? 5 : 3;
  const sideEach = Math.ceil(L / sideSpacing) + 1;
  const midEach = Math.ceil(L / midSpacing) + 1;
  const sideCols = sideEach * 2;
  const midCols = Math.max(n - 1, 0) * midEach;
  const totalCols = sideCols + midCols;
  const colPurchase = H + 0.7;

  // Arches (Spanish pattern; Iranian arches use the same 3 m rhythm)
  const archPerSpan = sp ? Math.ceil(L / 2.5) + 1 : Math.ceil(L / 3) + 1;
  const mainPerSpan = sp ? Math.ceil(Math.max(archPerSpan - 4, 0) / 2) : archPerSpan;
  const archCount = archPerSpan * n;
  const mainArch = mainPerSpan * n;
  const halfLen = W === 9.6 ? 5.5 : 5;
  const halfArches = archCount * 2;
  const braceEach = W === 9.6 ? 16 : W === 9 ? 14 : 12;

  // Gutters
  const gutterRows = n + 1;
  const gutterPerRow = Math.ceil(L / 5);
  const gutterPieces = gutterRows * gutterPerRow;
  const gutterKg = gutterPieces * 5.1 * 0.5 * 15.7;

  // Walls
  const wallLines = Math.max(0, Math.floor((H - 0.3 - 1) / 0.85) + 1);
  const perimeter = 2 * L + 2 * W * n;
  const endLines = ({ 2.5: 2, 3: 2, 3.5: 3, 4: 4, 4.5: 5, 5: 6 } as Record<number, number>)[H] ?? 4;
  const sideWallM = wallLines * 2 * L;
  const endWallM = endLines * W * n * 2 + n * 2 * (W === 9.6 ? 2 : 1.5) * 5;
  const blocks = Math.ceil(perimeter / (0.19 * 0.38));

  // Facade profiles
  const facadeSide = W === 9.6 ? n * 4 : n * 4;
  const facadeCrown = W === 9.6 ? n * 2 : 0;
  const facadeLen = facadeSide * (H + 1.8) + facadeCrown * (H + 2.9);

  const kFrames = L >= 10 ? 4 : 2;
  const skyN = p.skylight ? Math.min(n, Math.max(1, p.skylightSpans)) : 0;
  const wings = p.skylightButterfly ? 2 : 1;

  const items: Item[] = [
    { id: "columns", group: "سازه", title: "ستون‌های سازه", detail: `قوطی ۸۰×۸۰ ضخامت ۲ · ${fa(sideCols)} کناری + ${fa(midCols)} میانی · طول هر پایه ${fa(colPurchase)} متر`, unit: "متر", qty: totalCols * colPurchase, pieces: [{ length: colPurchase, count: totalCols }] },
    { id: "facade", group: "سازه", title: "پروفیل نما", detail: `قوطی ${W === 9.6 ? "۷۰×۷۰" : "۸۰×۸۰"} ضخامت ۲ · ${fa(facadeSide + facadeCrown)} عدد`, unit: "متر", qty: facadeLen, pieces: [{ length: H + 1.8, count: facadeSide }, ...(facadeCrown > 0 ? [{ length: H + 2.9, count: facadeCrown }] : [])] },
    { id: "plates", group: "سازه", title: "کفی سرستون", detail: "۲ عدد برای هر ستون", unit: "عدد", qty: totalCols * 2 },
    { id: "clamps", group: "سازه", title: "لوله‌گیر ستون", detail: "۲ جفت برای ستون میانی، ۱ جفت برای کناری", unit: "قطعه", qty: sideCols * 2 + midCols * 4 },
    { id: "arch-pipe", group: "کمان", title: "لوله کمان (قطر ۶۰)", detail: `${fa(archCount)} کمان · ${fa(halfArches)} نیم‌کمان × ${fa(halfLen)} متر`, unit: "متر", qty: halfArches * halfLen, pieces: [{ length: halfLen, count: halfArches }] },
    { id: "supporter", group: "کمان", title: "ساپورتر افقی کمان اصلی", detail: `لوله ۴۲ ضخامت ۲ · ${fa(mainArch)} عدد`, unit: "متر", qty: mainArch * W, pieces: [{ length: W, count: mainArch }] },
    { id: "headers", group: "کمان", title: "سرانداز میانی و تاج", detail: "۳ ردیف در هر دهانه، لوله ۳۲ و ۴۲", unit: "متر", qty: n * 3 * L, pieces: [{ length: L, count: n * 3 }] },
    { id: "braces", group: "کمان", title: "دستک کمان اصلی", detail: `لوله ۳۲ · ${fa(braceEach)} متر برای هر کمان + دستک تاج`, unit: "متر", qty: mainArch * braceEach + mainArch * 2 * 3.3, pieces: [{ length: braceEach, count: mainArch }, { length: 3.3, count: mainArch * 2 }] },
    { id: "k-brace", group: "بادبند", title: "بادبند K و V", detail: `${fa(kFrames)} قاب K + ۴ قاب V`, unit: "متر", qty: kFrames * 4.84 + kFrames * 2 * 1.1 + 4 * 2.5 + 4 * 3.5, pieces: [{ length: 4.84, count: kFrames }, { length: 1.1, count: kFrames * 2 }, { length: 2.5, count: 4 }, { length: 3.5, count: 4 }] },
    { id: "facade-brace", group: "بادبند", title: "بادبند و مورب نما", detail: "۴ بادبند نما + مورب ۵٫۳ متری", unit: "متر", qty: 12 + (facadeSide + facadeCrown) * 5.3, pieces: [{ length: 5.3, count: facadeSide + facadeCrown }, { length: 3, count: 4 }] },
    { id: "gutter", group: "ناودان", title: "ورق ناودان گالوانیزه", detail: `${fa(gutterRows)} ردیف × ${fa(gutterPerRow)} قطعه ۵٫۱ متری · عرض ۵۰ سانت · دو رول کل طول`, unit: "کیلو", qty: gutterKg, pieces: [{ length: gutterPieces * 5.1, count: 2 }] },
    { id: "concrete", group: "فونداسیون", title: "بتن فونداسیون ستون‌ها", detail: "۶۰×۶۰×۸۰ سانت برای هر ستون", unit: "متر مکعب", qty: totalCols * 0.288 },
  ];

  if (p.covering) {
    items.push(
      { id: "blocks", group: "پوشش و دیوار", title: "بلوک دیوار بتنی پیرامونی", detail: `محیط ${fa(perimeter)} متر · بلوک ۱۹×۳۸`, unit: "عدد", qty: blocks },
      { id: "wall-profile", group: "پوشش و دیوار", title: "پروفیل نگهدارنده پوشش دیواره", detail: `${fa(wallLines)} ردیف هر ۸۵ سانت · شاخه ۵ متری`, unit: "شاخه", qty: Math.ceil(sideWallM / 5) + Math.ceil(endWallM / 5) },
      { id: "plastic", group: "پوشش و دیوار", title: "نایلون پوشش سقف و دیواره", detail: "سطح کمان‌ها + دیواره‌ها + ۱۰٪ پرت", unit: "متر مربع", qty: (n * L * (halfLen * 2) + perimeter * H) * 1.1 },
    );
    items.push({ id: "tube", group: "پوشش و دیوار", title: "لوله طولی پلاستیک‌سفت‌کن", detail: "لوله ۳۲ · طول سازه + ۶۰ سانت", unit: "متر", qty: (2 + Math.max(0, (gutterRows - 2) * 2)) * (L + 0.6), pieces: [{ length: L + 0.6, count: 2 + Math.max(0, (gutterRows - 2) * 2) }] });
  }
  if (skyN > 0)
    items.push(
      { id: "sky-profile", group: "پنجره سقفی", title: "پروفیل نورد پنجره سقفی", detail: `${fa(skyN)} دهانه · ${p.skylightButterfly ? "بال‌کبوتری" : "یک‌طرفه"}`, unit: "متر", qty: skyN * archPerSpan * wings * 1.5, pieces: [{ length: 1.5, count: skyN * archPerSpan * wings }] },
      { id: "sky-pipe", group: "پنجره سقفی", title: "لوله ردیف پنجره سقفی", detail: "یک ردیف در طول هر بال", unit: "متر", qty: skyN * wings * L, pieces: [{ length: L, count: skyN * wings }] },
    );
  return items.map((i) => ({ ...i, qty: Math.round(i.qty * 10) / 10 }));
}

export const area = (p: Inputs) => p.spans * p.width * totalLength(p);
