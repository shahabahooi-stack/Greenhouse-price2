// مدل تمیز شیت‌های «پنجره یک‌طرفه» (win1) و «پنجره دوطرفه» (win2).
// این دو شیت در اکسل ۱۵۶ ردیف یکسان داشتند و فقط در دو سلول (لولهٔ پنجره و کرپی پنجره) فرق داشتند؛
// حالا یک مدل با پارامتر sides (۱ یا ۲) هر دو را می‌سازد.

export interface WindowInputs {
  columnHeight: number; totalWidth: number; length: number; spanWidth: number;
}

const STEEL_DENSITY = 0.785, SHEET_T = 0.2, PI_ROUGH = 3.14;
const ARCH_LENGTH = 11.2;       // طول لولهٔ هر کمان
const WIRE_KG_DIVISOR = 24;     // متر سیم مفتول در هر کیلو
const pipeStickKg = (dia: number) => STEEL_DENSITY * SHEET_T * PI_ROUGH * dia * 6;

export function windowModel({ columnHeight: H, totalWidth: W, length: L, spanWidth: w }: WindowInputs, sides: 1 | 2) {
  const spans = w ? W / w : 0;
  const linesPerSide = L / 3.5 + 1;
  const middleFactor = Math.abs(W / 9.6 - 2);
  const hasMiddle = spans < 2 ? 0 : 1;

  // ستون‌ها
  const innerColumns = (L / 7 + 1) * (middleFactor + 1) * hasMiddle;
  const sideColumns = linesPerSide * 2;
  const columns = innerColumns + sideColumns;
  const columnMetres = columns * H + columns * 0.6;
  const headClamps = (spans + 1) * linesPerSide;
  const rodMetres = columns * 0.25;
  const threadedRods = rodMetres;

  // کمان‌ها
  const sideSecondaryArches = linesPerSide / 2 - 0.5;
  const middleSecondaryArches = ((linesPerSide - 2) / 2 - 0.5) * middleFactor;
  const sideMainArches = linesPerSide / 2 - 1.5;
  const middleMainArches = (middleFactor / 2 - 0.5) * (spans - 2);
  const mainArches = sideMainArches + middleMainArches;
  const facadeArches = spans * 2;
  const arches = sideSecondaryArches + middleSecondaryArches + sideMainArches + middleMainArches + facadeArches;
  const archMetres = arches * ARCH_LENGTH;
  const archSticks = archMetres / 6;

  // ساپورت‌ها
  const mainSupporters = mainArches, sideSupporters = sideSecondaryArches;
  const supporters = mainSupporters + sideSupporters;
  const supporterMetres = supporters * w;
  const supporterSticks = supporterMetres / 6;

  // دستک کمان‌ها
  const braceMetres = 21.5 * mainArches + 15.3 * sideSecondaryArches;
  const braceSticks = braceMetres / 6;
  const lampClamp6x3 = mainArches * 5 + 5 * sideSecondaryArches;
  const lampClamp5x3 = 3 * sideSupporters + 6 * mainSupporters;
  const slipBolts = arches * 2 + supporters * 2;
  const slipNuts = slipBolts;
  const conicalClamp6 = arches * 2;
  const conicalClamp5 = supporters * 2;

  // سرانداز
  const headerMetres = spans * L * 3;
  const headerSticks = headerMetres / 6;
  const archClamps6x4 = arches * 3;
  const archClampScrews8x2 = archClamps6x4 * 4;

  // دستک ناودان
  const gutterEnds = (spans + 1) * 2;
  const gutterBraceSides = (spans - 1) * 2;
  const gutterBraceInner = innerColumns * 2;
  const gutterBraces = gutterBraceSides + gutterBraceInner;
  const gutterBraceMetres = gutterBraces * 2.25;
  const gutterBraceSticks = gutterBraceMetres / 6;
  const gutterBraceScrews = gutterBraces / 2;

  // پلاستیک‌کش
  const pullerMetres = spans * 2 * L + spans * 2 * 2 * 0.4;
  const pullerSticks = pullerMetres / 6;
  const pullerClamps = pullerMetres / 2;
  const pullerFlanges = gutterEnds * 2 - 4;
  const sealWashersBase = gutterBraceScrews + pullerClamps;
  const sealWashers = sealWashersBase + gutterBraces + headClamps * 2;

  // پنجره (تنها بخش وابسته به یک‌طرفه/دوطرفه)
  const windowPipeMetres = L * spans * sides;
  const windowPipeSticks = windowPipeMetres / 6;
  const windowClamps = arches * sides;
  const railSets = windowClamps, windowBraces = windowClamps, crownClamps = windowClamps;
  const crownBushings = windowClamps * 2;
  const windowScrews10x10 = crownClamps * 2;
  const windowScrews8x5Crown = crownClamps * 4;
  const sweepClamps = windowBraces;
  const windowScrews8x5Sweep = sweepClamps * 2;
  const windowScrews8x5 = windowScrews8x5Crown + windowScrews8x5Sweep;
  const gearMotors = spans;

  // نمای جلو و عقب
  const facadeMetres70 = spans * 3 * (H + 1.5) * 2;
  const facadeSticks70 = facadeMetres70 / 6;

  // پروفیل U
  const wallLines = (H - 1) / 0.71;
  const uArchMetres = 4 * spans * 2;
  const uWallMetres = wallLines * L * 2;
  const uFacadeMetres = (wallLines - 0.5) * W * 2;
  const uMetres = uFacadeMetres + uWallMetres + uArchMetres;
  const uSticks = uMetres / 5;
  const uClamp70 = spans * 27 * 2;
  const uClampScrews8x4 = uClamp70 * 2;
  const rawlUWall = uWallMetres / 3.5 + uFacadeMetres / 9.6;
  const rawlMiddle = ((L / 7 - 1) * middleFactor) * 4;
  const rawlPerimeter = (((linesPerSide - 2) / 2 - 0.5) * 2) + (spans - 1) * 2;
  const rawlbolts = rawlUWall + rawlMiddle + rawlPerimeter;
  const squareWashers = uClampScrews8x4 + rawlUWall;

  // سیم بکسل برای کشت
  const cableSingleClamps = sideColumns + (spans - 1) * 2;
  const cableDoubleClamps = innerColumns - (spans - 1) * 2;
  const cableClampScrews = cableSingleClamps + cableDoubleClamps * 2;
  const cableMetres = (linesPerSide - 1) * W + (linesPerSide - 1) * 0.5;
  const cableTensioners = (linesPerSide - 1) * 2;

  // سیم مفتول
  const wireMetresShort = 8.5 * spans * L;
  const wireMetresLong = (ARCH_LENGTH / 0.3) * spans * L;
  const wireKgLong = wireMetresLong / WIRE_KG_DIVISOR;
  const wireKgShort = wireMetresShort / WIRE_KG_DIVISOR;
  const wireKg = wireKgLong + wireKgShort;

  // وزن شاخه‌ها (برای قیمت‌گذاری)
  const kg70 = ((70 * 4) * SHEET_T * 600 * STEEL_DENSITY) / 1000;
  const kg70Waste = kg70 * 1.15;
  const kgPipe3 = pipeStickKg(3), kgPipe4 = pipeStickKg(4), kgPipe6 = pipeStickKg(6);
  const kgPipe3Waste = kgPipe3 * 1.189, kgPipe4Waste = kgPipe4 * 1.17, kgPipe6Waste = kgPipe6 * 1.1;

  // پنج‌گانهٔ B که چند سلول را جمع می‌کنند
  const pipe30Sticks = pullerSticks + windowPipeSticks + braceSticks + gutterBraceSticks;

  return {
    columnHeight: H, totalWidth: W, length: L, spanWidth: w, zero: 0,
    spans, linesPerSide, middleFactor, hasMiddle, innerColumns, sideColumns, columns, columnMetres, headClamps, rodMetres, threadedRods,
    sideSecondaryArches, middleSecondaryArches, sideMainArches, middleMainArches, mainArches, facadeArches, arches, archMetres, archSticks,
    mainSupporters, sideSupporters, supporters, supporterMetres, supporterSticks,
    braceMetres, braceSticks, lampClamp6x3, lampClamp5x3, slipBolts, slipNuts, conicalClamp6, conicalClamp5,
    headerMetres, headerSticks, archClamps6x4, archClampScrews8x2,
    gutterEnds, gutterBraceSides, gutterBraceInner, gutterBraces, gutterBraceMetres, gutterBraceSticks, gutterBraceScrews,
    pullerMetres, pullerSticks, pullerClamps, pullerFlanges, sealWashersBase, sealWashers,
    windowPipeMetres, windowPipeSticks, windowClamps, railSets, windowBraces, crownClamps, crownBushings,
    windowScrews10x10, windowScrews8x5Crown, windowScrews8x5Sweep, windowScrews8x5, sweepClamps, gearMotors,
    facadeMetres70, facadeSticks70,
    uArchMetres, uWallMetres, uFacadeMetres, uMetres, uSticks, uClamp70, uClampScrews8x4, rawlUWall, rawlMiddle, rawlPerimeter, rawlbolts, squareWashers,
    cableSingleClamps, cableDoubleClamps, cableClampScrews, cableMetres, cableTensioners,
    wireMetresShort, wireMetresLong, wireKgLong, wireKgShort, wireKg,
    kg70, kg70Waste, kgPipe3, kgPipe4, kgPipe6, kgPipe3Waste, kgPipe4Waste, kgPipe6Waste, pipe30Sticks,
  };
}
export type WindowModel = ReturnType<typeof windowModel>;
