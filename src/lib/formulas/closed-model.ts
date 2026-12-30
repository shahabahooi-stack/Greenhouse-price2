// مدل تمیز شیت «سازه بدون پنجره».
// هر کمیت یک نام معنادار دارد و فقط یک‌بار حساب می‌شود؛ کد قبلی همین روابط را
// با ۱۵۰ سلول و ارجاع‌های زنجیره‌ای نوشته بود. مقدارها با نسخهٔ قبلی یکسان است.

export interface ClosedInputs {
  columnHeight: number; // ارتفاع تا زیر ناودان (متر)
  totalWidth: number;   // عرض کل (متر)
  length: number;       // طول گلخانه (متر)
  spanWidth: number;    // عرض دهانه (متر)
}

// ثابت‌های کارگاهی (هر کدام قبلاً چندین بار داخل فرمول‌ها تکرار شده بود)
export const STEEL_DENSITY = 0.785;      // چگالی آهن
export const SHEET_THICKNESS = 0.02;     // ضخامت ورق ناودان
export const PIPE_STICK = 6;             // طول شاخهٔ لوله (متر)
export const U_STICK = 5;                // طول شاخهٔ پروفیل U (متر)
export const COLUMN_SPACING = 2.5;       // فاصلهٔ ستون‌ها و کمان‌ها (متر)
export const WALL_LINE_SPACING = 0.71;   // فاصلهٔ ردیف‌های پروفیل U دیواره (متر)
export const ARCH_LENGTH = 12;           // طول لولهٔ هر کمان (متر)
export const BRACE_LENGTH = 8.5;         // طول دستک کمان اصلی (متر)
export const BRACE_TO_COLUMN_LENGTH = 2.09;
export const GUTTER_WEIGHT_FACTOR = 500;
export const GUTTER_PIECE_LENGTH = 5;   // طول قطعهٔ کارگاهی ناودانی (متر)
export const GUTTER_OVERLAP = 0.1;     // اورلب هر قطعهٔ ۵ متری (متر)
export const PI_ROUGH = 3.14;

export function closedModel({ columnHeight: H, totalWidth: W, length: L, spanWidth: w }: ClosedInputs) {
  const spans = w ? W / w : 0; // تعداد دهانه؛ عرض دهانهٔ صفر یعنی بدون دهانه
  const gutterRuns = spans + 1;

  // ── ستون‌ها ──
  const columnPairs = L / COLUMN_SPACING;
  const columnsPerLine = columnPairs + 1;
  const innerColumns = (spans - 1) * (L / 5 - 1);
  const perimeterColumns = 2 * columnsPerLine + 2 * (spans - 1);
  const columns = innerColumns + perimeterColumns;

  // ── کمان‌ها ──
  const endArches = spans * 2;
  const secondaryArches = (columnPairs / 2) * spans;
  const mainArches = (columnPairs / 2 - 1) * spans;
  const arches = endArches + secondaryArches + mainArches;
  const archPipeSticks = (arches * ARCH_LENGTH) / PIPE_STICK;
  const supporterSticks = (mainArches * w) / PIPE_STICK;

  // ── سرانداز ──
  const header4Sticks = (spans * L) / PIPE_STICK;
  const header3Sticks = (spans * 2 * L) / PIPE_STICK;
  const archClamp6x4 = arches;
  const archClamp6x3 = arches * 2;
  const archClampScrews8x2 = (archClamp6x3 + archClamp6x4) * 4;

  // ── دستک کمان اصلی ──
  const braceToColumnCount = mainArches * 2;
  const braceToColumnMetres = braceToColumnCount * BRACE_TO_COLUMN_LENGTH;
  const braceMetres = BRACE_LENGTH * mainArches + braceToColumnMetres;
  // توجه: طول دستک به ستون این‌جا دوباره اضافه می‌شود (در اکسل هم همین بود)
  const braceSticks = (braceMetres + braceToColumnMetres) / PIPE_STICK;
  const lampClamp6x3 = mainArches * 5;
  const lampClamp4x3 = mainArches * 4 + braceToColumnCount;
  const doubleArmClamp80 = innerColumns;
  const singleArmClamp80 = columnPairs - 2;
  const archDoubleScrews8x3 = doubleArmClamp80 * 2 + singleArmClamp80 + lampClamp4x3 + lampClamp6x3;

  // ── نمای جلو و عقب ──
  const facadeMetres70 = spans * 3 * (H + 1.5) * 2;
  const facadeSticks70 = facadeMetres70 / PIPE_STICK;
  const facadePosts = spans * 3 * 2;          // هم تعداد پروفیل نما و هم بادبند نما
  const facadeBraceSticks = (facadePosts * 3.5) / PIPE_STICK;
  const armClamp80 = (spans + 1) * 2;
  const armClamp70 = facadePosts;
  const lampClamp4 = spans * 2;
  const facadeDoubleScrews8x3 = lampClamp4 + armClamp70 + armClamp80;

  // ── پروفیل U ──
  const wallLines = (H - 1) / WALL_LINE_SPACING;
  const uArch = 4 * spans * 2;
  const uWall = wallLines * L * 2;
  const uFacadeWall = (wallLines - 0.5) * W * 2;
  const uMetres = uArch + uWall + uFacadeWall;
  const uSticks = uMetres / U_STICK;
  const uClamp70 = spans * 27 * 2;
  const uClamp80 = (H - 1) * perimeterColumns;
  const uClampScrews8x3 = uClamp70 * 2 + uClamp80 * 2;

  // ── بادبند میلگرد ──
  const rebarSticks = (spans + 1) * 2;
  const rebarArmClamps = rebarSticks * 4;

  // ── ناودان ──
  // هر قطعهٔ ۵ متری ناودانی ۱۰ سانت اورلب دارد؛ طول مؤثر هر قطعه ۵٫۱ متر است.
  const gutterPiecesPerRun = Math.ceil(L / GUTTER_PIECE_LENGTH);
  const gutterLength = gutterPiecesPerRun * (GUTTER_PIECE_LENGTH + GUTTER_OVERLAP) * gutterRuns;
  const gutterWeight = gutterLength * SHEET_THICKNESS * STEEL_DENSITY * GUTTER_WEIGHT_FACTOR;

  // ── بست‌ها و پیچ‌های سرستون ──
  const headClamps = gutterRuns * columnsPerLine;
  const headClampsSingle = columnsPerLine * 2;
  const headClampsDouble = columns - headClampsSingle;
  const headScrews8x2 = 12 * headClampsDouble + 6 * headClampsSingle;
  const headScrews10x9 = headClampsDouble * 4 + headClampsSingle * 2;
  const headScrews10x10 = headClamps * 2;
  const headScrews8x3ToGutter = headClamps * 2;

  // ── پلاستیک‌کش ──
  const pullerMetres = spans * 2 * L + spans * 2 * 2 * 0.4;
  const pullerSticks = pullerMetres / PIPE_STICK;
  const pullerClamps = pullerMetres / 2;
  const pullerFlanges = spans * 2 * 2;
  // هشدار: در اکسل، واشر آببند به سلول‌های H22 و H19 (که صفر هستند) اشاره می‌کند، نه به
  // بادبند نما و پیچ‌های U که هم‌نام‌اند. رفتار قبلی حفظ شده؛ اگر اشتباه است، اینجا اصلاح شود.
  const sealWashers = pullerClamps;

  return {
    spans, gutterRuns, columnPairs, columnsPerLine, innerColumns, perimeterColumns, columns,
    endArches, secondaryArches, mainArches, arches, archPipeSticks, supporterSticks,
    header4Sticks, header3Sticks, archClamp6x4, archClamp6x3, archClampScrews8x2,
    braceToColumnCount, braceToColumnMetres, braceMetres, braceSticks,
    lampClamp6x3, lampClamp4x3, doubleArmClamp80, singleArmClamp80, archDoubleScrews8x3,
    facadeMetres70, facadeSticks70, facadePosts, facadeBraceSticks, armClamp80, armClamp70, lampClamp4, facadeDoubleScrews8x3,
    wallLines, uArch, uWall, uFacadeWall, uMetres, uSticks, uClamp70, uClamp80, uClampScrews8x3,
    rebarSticks, rebarArmClamps, gutterPiecesPerRun, gutterLength, gutterWeight,
    headClamps, headClampsSingle, headClampsDouble, headScrews8x2, headScrews10x9, headScrews10x10, headScrews8x3ToGutter,
    pullerMetres, pullerSticks, pullerClamps, pullerFlanges, sealWashers,
  };
}
export type ClosedModel = ReturnType<typeof closedModel>;

// وزن یک شاخه از هر پروفیل/لوله (کیلوگرم) و ضریب پرت؛ در شیت قبلی هم بود
const weigh = (perimeterMm: number, stickMetres: number) => (perimeterMm * SHEET_THICKNESS * stickMetres * 1000 * STEEL_DENSITY) / 1000;
export const profile70Kg = weigh(70 * 4, 6);
export const profile80Kg = weigh(80 * 4, 6);
export const pipeKgPerMetre = (diameter: number) => STEEL_DENSITY * SHEET_THICKNESS * PI_ROUGH * diameter;
