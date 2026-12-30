// مدل تمیز پوشش (پلی‌کربنات، پلاستیک و پروفیل‌های آلومینیومی).
export interface CoverInputs {
  spans: number; length: number; totalWidth: number; columnHeight: number;
  coveringMaterial?: string; // plastic-roof-and-walls یعنی بدنه هم پلاستیک است
  uMetres: number;        // متراژ کل پروفیل U سازه (از شیت سازه)
  pullerMetres: number;   // متراژ پلاستیک‌کش (از شیت سازه)
  padArea: number; fans: number; exhaustFans: number; padRollHeight: number; // از شیت سرمایش
}

const ARC_AREA_PER_SPAN = 14;   // مساحت قسمت قوس هر دهانه
const POLY_SHEET_AREA = 12;     // مساحت هر برگ پلی‌کربنات
const ARCH_LENGTH = 10;
const PLASTIC_KG_PER_M2 = 0.24;
const PLASTIC_WASTE = 0.1;   // ده درصد پرت پلاستیک
// وزن هر شاخه (کیلوگرم) به ترتیب: P، F، t، N5، N3، H، L، Z
const KG = { P: 1.85, F: 1.65, t: 0.45, N5: 3.8, N3: 1.65, H: 2.3, L: 2.3, Z: 0.3 };

export function coverModel(i: CoverInputs) {
  const { spans, length: L, totalWidth: W } = i;
  const effectiveHeight = i.columnHeight - 1;

  // پلی‌کربنات
  const polyWalls = L * effectiveHeight * 2;
  const polyFacade = ARC_AREA_PER_SPAN * spans * 2.1 + W * effectiveHeight * 2.1;
  const polyArea = polyWalls + polyFacade - i.padArea;
  const polySheets = polyArea / POLY_SHEET_AREA;
  const polySheetsFinal = polySheets * 0.1 + polySheets;   // ده درصد پرت

  // پلاستیک: سقف روی کمان‌ها + بدنه روی محیط پیرامونی سازه
  const spanWidth = spans > 0 ? W / spans : 0;
  const plasticRoofArea = (spanWidth >= 9.6 ? 11 : 10) * L * spans;
  const perimeter = 2 * (L + W);
  const plasticWalls = i.coveringMaterial === 'plastic-roof-and-walls';
  const plasticWallArea = plasticWalls ? perimeter * i.columnHeight : 0;
  const plasticRawArea = plasticRoofArea + plasticWallArea;
  const plasticWasteArea = plasticRawArea * PLASTIC_WASTE;   // ده درصد پرت برش و هم‌پوشانی
  const plasticArea = plasticRawArea + plasticWasteArea;
  const plasticKg = plasticArea * PLASTIC_KG_PER_M2;

  // متراژ پروفیل‌ها
  const wallMetres = L * 2 + W * 2;
  const sideGutterMetres = L * 2;
  const cornerMetres = effectiveHeight * 4;
  const facadeArchMetres = ARCH_LENGTH * spans * 2;
  const fanSurroundMetres = 1.4 * 3 * i.fans + 1 * 3 * i.exhaustFans;
  const polyJoinMetres = ((L / 2.1) + 1) * effectiveHeight + ((W / 2.1) * 2) * (effectiveHeight * 1.4);
  const removedJoinMetres = (W / 2.1) * i.padRollHeight;
  const pMetres = wallMetres, fMetres = sideGutterMetres, tMetres = i.uMetres;
  const n5Metres = facadeArchMetres + cornerMetres, n3Metres = fanSurroundMetres;
  const hMetres = polyJoinMetres - removedJoinMetres, lMetres = facadeArchMetres;
  const zMetres = (i.pullerMetres / 0.5) * 7;

  // تعداد شاخه
  const pSticks = pMetres / 6, fSticks = fMetres / 5, tSticks = tMetres / 3, n5Sticks = n5Metres / 6;
  const n3Sticks = n3Metres / 6, hSticks = hMetres / 6, lSticks = lMetres / 5, zSticks = zMetres / 300;

  // وزن آلومینیوم
  const pKg = pSticks * KG.P, fKg = KG.F * fSticks, tKg = KG.t * tSticks, n5Kg = KG.N5 * n5Sticks;
  const n3Kg = KG.N3 * n3Sticks, hKg = KG.H * hSticks, lKg = KG.L * lSticks, zKg = zSticks * KG.Z;
  const aluminumKg = pKg + fKg + tKg + n5Kg + n3Kg + hKg + lKg + zKg;

  // پیچ و فنر
  const autoScrews = tMetres / 0.5 + n5Metres / 0.3 + n3Metres / 0.3 + lMetres / 0.4;
  const rawlScrews = pMetres / 1;
  const springs = (lSticks * 5) / 2;

  return {
    spans, length: L, totalWidth: W, columnHeight: i.columnHeight, effectiveHeight,
    polyWalls, polyFacade, padArea: i.padArea, polyArea, polySheets, polySheetsFinal, perimeter, plasticRoofArea, plasticWallArea, plasticArea, plasticKg,
    wallMetres, sideGutterMetres, cornerMetres, facadeArchMetres, fanSurroundMetres, polyJoinMetres, removedJoinMetres, uMetres: i.uMetres, pullerMetres: i.pullerMetres,
    pMetres, fMetres, tMetres, n5Metres, n3Metres, hMetres, lMetres, zMetres,
    pSticks, fSticks, tSticks, n5Sticks, n3Sticks, hSticks, lSticks, zSticks,
    pKg, fKg, tKg, n5Kg, n3Kg, hKg, lKg, zKg, aluminumKg, autoScrews, rawlScrews, springs,
  };
}
export type CoverModel = ReturnType<typeof coverModel>;
