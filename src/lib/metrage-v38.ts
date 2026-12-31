// @ts-nocheck — پورت ماشینی موتور v38؛ تایپ‌ها در adapter (workbook-metrage.ts) پوشش داده می‌شوند.
// موتور متره v38 — پورت TypeScript از computeMetre در پیش‌نمایش تازه (بر مبنای اکسل metreh_golkhaneh_v38).
// منطق محاسباتی عیناً از موتور مرجع تأییدشده منتقل شده است؛ بدون localStorage و بدون منطق نمایشی.
// دو تغییر حداقلی نسبت به مرجع: (۱) corridorActive نیازمند corridorEnabled!==false است تا adapter سایت قبلی
// بتواند کوریدور را بر اساس p.reverseCorridor فعال/غیرفعال کند؛ (۲) meta.cooling.tankWork برای diagnostics افزوده شده است.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type V38Prices = Record<string, number>;
export type V38Inputs = Record<string, any>;
export interface V38Item { section: string; title: string; unit: string; qty: number; price: number; amount: number; desc: string; sec: string; key?: string; buy?: unknown }
export interface V38Buy { group: string; title: string; spec: string; unit: string; qty: number; price: number; amount: number; note: string; supplierCat: string; sec: string; key?: string }
export interface V38Result {
  inputs: Record<string, any>; items: V38Item[]; subtotal: number; installAmount: number; installPerM2: number;
  total: number; fabAmount: number; fabInItems: number; includeSections: Record<string, boolean>;
  buy: V38Buy[]; buyTotal: number; meta: Record<string, any>;
}
const fa = (n: any, d?: number) => { const x = Number(n) || 0; return x.toLocaleString("fa-IR", d !== undefined ? { minimumFractionDigits: d, maximumFractionDigits: d } : {}); };
const money = (n: any) => fa(Math.round(Number(n) || 0)) + " تومان";
const esc = (s: any) => String(s ?? "").replace(/[<>&"']/g, (c: string) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const num = (v: any, fb?: number) => { const x = parseFloat(String(v).replace(/[۰-۹]/g, (d: string) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/٬/g, "").replace(/,/g, "")); return isNaN(x) ? (fb ?? 0) : x; };

function defaultPrices() {
  return {
    skeletonKg: 165000,        // تومان/کیلو اسکلت گالوانیزه
    plasticM2: 28500,          // پلاستیک ۲۲۰ میکرون
    polyM2: 94500,             // پلی‌کربنات
    profileM: 148000,          // پروفیل H/U هر متر
    padM2: 2380000,            // پد سلولزی هر مترمربع
    coolerM2: 1150000,         // پوشال کولری هر مترمربع
    fan14: 38500000,           // فن ۱٫۴×۱٫۴
    fan10: 21500000,           // فن ۱×۱
    fogNozzle: 430000,         // نازل سرامیکی فوگر
    fogPump20: 198000000,      // پمپ فوگر ۲۰ لیتر/دقیقه ۲۰۰ بار
    fogPump135: 142000000,     // پمپ فوگر ۱۳٫۵ لیتر/دقیقه ۲۰۰ بار
    furnace300: 215000000,     // کوره ۳۰۰ هزار
    furnace250: 168000000,     // کوره ۲۵۰ هزار
    concreteM3: 2480000,       // بتن آماده هر مترمکعب
    blockM2: 685000,           // دیوار بلوکی ۱ متری هر مترمربع
    installPct: 18,            // نصب سازه و تجهیزات (٪)
    fabM2: 0,                  // ساخت داخلی هر مترمربع — در اکسل v38 نرخ B15 خالی است یعنی صفر؛ فقط با ورود کاربر پر می‌شود (فقط داخل مبلغ اسکلت)
    // --- اقلام جدید موتور v38 (لیست خرید واقعی) ---
    pipe60M: 356000,           // لوله کمان ۶۰×۱٫۵ ورق فابریک (تومان/متر)
    pipe42M: 325000,           // لوله ۴۲×۲ (تومان/متر)
    pipe32M: 186000,           // لوله ۳۲×۱٫۵ دستک و بادبند (تومان/متر)
    sheetGalvKg: 173000,       // ورق گالوانیزه ۲ میل (تومان/کیلوگرم)
    sheetBlackKg: 152000,      // ورق سیاه (تومان/کیلوگرم)
    boltSet: 95000,            // ست پیچ‌ومهره و واشر (تومان/ست)
    polySheet: 1190700,        // شیت پلی‌کربنات ۲٫۱×۶ (تومان/شیت)
    aluProfileM: 320000,       // پروفیل آلومینیوم H/F/پاسار (تومان/متر)
    tapeRoll: 1450000,         // چسب آلومینیوم رول ۵۰ متری (تومان/رول)
    padFrameM: 285000,         // قاب پد گالوانیزه (تومان/متر طول)
    padPump: 68500000,         // پمپ کف‌کش پد (تومان)
    padTank: 68500000,         // منبع دفن‌شده پد (تومان، بر حسب سایز میانگین)
    padPlumbingSet: 48500000,  // لوله‌کشی و اتصالات آب پد (تومان/ست)
    skylightM: 425000,         // پنجره/دریچه سقفی (تومان/متر)
    fogFilterSet: 68500000,    // ایستگاه فیلتراسیون و اتاقک فوگر (تومان/ست)
    paRoll50: 6850000,         // لوله پلی‌آمید فوگر رول ۵۰ متری (تومان/رول)
    fogFittingsSet: 18500000,  // اتصالات خطوط فوگر (تومان/ست)
    fogSolenoid: 6850000,      // شیر برقی زون فوگر (تومان/عدد)
    circFan: 18500000,         // فن سیرکوله (تومان/دستگاه)
    roofVentLine: 0,           // دریچه سقفی فوگر به‌ازای هر خط (۰ = خودکار از skylightM×طول)
    rollupM: 310000,           // رول‌آپ کناری (تومان/متر)
    fogTank: 38500000,         // منبع ذخیره فوگر (تومان)
    burner: 38500000,          // مشعل کوره (تومان/دستگاه)
    furnaceFan: 28500000,      // فن حلزونی کوره (تومان/دستگاه)
    chimneyM: 685000,          // دودکش کوره (تومان/متر)
    thermostatSet: 9850000,    // ترموستات و سنسور هر کوره (تومان/ست)
    ductM: 165000,             // کانال پلاستیکی سوراخ‌دار (تومان/متر)
    cementBag: 185000,         // سیمان کیسه ۵۰ کیلویی (تومان/کیسه)
    sandKg: 4200,              // ماسه شسته (تومان/کیلوگرم)
    gravelKg: 3800,            // شن بتن (تومان/کیلوگرم)
    block: 54800,              // بلوک سیمانی ۳۸×۱۹×۱۹ (تومان/عدد)
    aluSet: 48500000,          // ست پروفیل آلومینیوم بدنه پلی‌کربنات (تومان)
    lockinkM: 38500,           // لاکینک (تومان/متر)
    lockinkBranch: 192500,     // لاکینک شاخه ۵ متری (تومان/شاخه)
    springBranch: 185000,      // قفل فنر ۲ متری (تومان/شاخه)
    sheetGalv2mm: 5450000,     // شیت ورق گالوانیزه ۲ میل ۱×۲ (تومان/شیت)
    sheetBlack3mm: 4800000,    // شیت ورق سیاه ۳ میل ۱×۲ (تومان/شیت)
    sheetBlack6mm: 9600000,    // شیت ورق سیاه ۶ میل ۱×۲ (تومان/شیت)
  };
}
function xlRound(x, d) { const f = Math.pow(10, d || 0); return Math.round((Number(x) || 0) * f) / f; }
function xlRoundUp(x) { return Math.ceil((Number(x) || 0) - 1e-9); }
function xlOddNum(s) { const m = String(s || "").match(/(\d+(?:[٫.,]\d+)?)/); return m ? parseFloat(m[1].replace("٫", ".").replace(",", ".")) : 0; }

const XL38_SPAN = { // جدول دهانه: عرض دهانه → [طول کمان، پایه نما در هر دهانه، مقطع پایه، وزن/متر پایه، عرض رول]
  8: [10, 2, "80×80×2", 4.9, 10], 8.5: [10, 2, "80×80×2", 4.9, 10],
  9: [11, 3, "70×70×2", 4.27, 11], 9.6: [11, 3, "70×70×2", 4.27, 12],
};
const XL38_GUTTER = { 4: ["80×80×2", 4.9], 4.5: ["80×80×2", 4.9], 5: ["90×90×2", 5.5] }; // جدول دهانه (ناودان)
const XL38_STD_POWERS = [370, 550, 750, 1100, 1500, 2200, 3000, 4000, 5500, 7500, 11000];
function xl38StdPower(w) {
  for (const s of XL38_STD_POWERS) if (s >= w) return s;
  return Math.ceil(w / 500) * 500;
}
function xl38ArchGeometry(span, posts) {
  // محاسبه قوس اکسل: s=archLen/2, H=2.5, نیوتن ×۴ روی x
  const row = XL38_SPAN[span] || XL38_SPAN[9];
  const archLen = row[0], s = archLen / 2, H = 2.5;
  const c = Math.sqrt(Math.pow(span / 2, 2) + H * H), F = c / s;
  let x = Math.sqrt(Math.max(0, 6 * (1 - F)));
  for (let i = 0; i < 4; i++) x = x - (Math.sin(x) - F * x) / (Math.cos(x) - F);
  const R = s / (2 * x), d = Math.sqrt(Math.max(0, R * R - c * c / 4));
  const N = span / 4 + d * H / c, O = H / 2 - d * (span / 2) / c;
  const P = xlRound(O + Math.sqrt(Math.max(0, R * R - Math.pow(span / (posts + 1) - N, 2))), 2);
  const Q = posts === 3 ? H : 0;
  const Rbrace = xlRound(Math.sqrt(Math.pow((0.239 - 0.171) * span, 2) + Math.pow(O + Math.sqrt(Math.max(0, R * R - Math.pow(0.239 * span - N, 2))), 2)), 2);
  const Sinner = xlRound(Math.sqrt(Math.pow((0.339 - 0.239) * span, 2) + Math.pow(O + Math.sqrt(Math.max(0, R * R - Math.pow(0.239 * span - N, 2))), 2)), 2);
  const TtoCrown = xlRound(Math.sqrt(Math.pow((0.5 - 0.339) * span, 2) + H * H), 2);
  const Usmall = span === 9.6 ? xlRound(Math.sqrt(Math.pow((0.171 - 0.087) * span, 2) + Math.pow(O + Math.sqrt(Math.max(0, R * R - Math.pow(0.087 * span - N, 2))), 2)), 2) : 0;
  return { archLen, R, N, O, P, Q, Rbrace, Sinner, TtoCrown, Usmall, facadePosts: posts, x };
}
function xl38SpacedWidth(span, atFrac) {
  // عرض خالص دهانه در ارتفاع atFrac از قوس (برای ردیف‌های H/U روی قوس) — همان فرمول اکسل
  const g = xl38ArchGeometry(span, (XL38_SPAN[span] || XL38_SPAN[9])[1]);
  const inner = Math.sqrt(Math.max(0, g.R * g.R - Math.pow(2.5 * atFrac - g.O, 2)));
  return xlRound(span - 2 * (g.N - inner), 2);
}

export function computeMetre38(p: V38Inputs, prices?: V38Prices): V38Result {
  const P = Object.assign(defaultPrices(), prices || {});
  const length = num(p.length, 30), span = num(p.span, 9), bays = Math.max(1, Math.round(num(p.bays, 6)));
  const gutter = num(p.gutter, 4);
  const width = xlRound(span * bays, 2);
  const isSpanish = p.model !== "iranian";
  const modelName = isSpanish ? "اسپانیایی" : "ایرانی";
  const pipeType = p.pipeType === "آبکاری" ? "آبکاری" : "ورق فابریک";
  const galvPct = 0.1; // ورودی B7
  const spanRow = XL38_SPAN[span] || XL38_SPAN[9];
  const archLen = spanRow[0], facadePosts = spanRow[1], mainColSpec = spanRow[2], mainColKg = spanRow[3], rollWidth = spanRow[4];
  const gutterRow = XL38_GUTTER[gutter] || XL38_GUTTER[4];
  const geo = xl38ArchGeometry(span, facadePosts);
  const isPlasticBody = (p.coverBody || "plastic") !== "poly";
  const roofIsPoly = p.coverRoof === "poly"; // فقط انتخاب صریح پوشش سقف؛ بدنه پلی‌کربنات سقف را پلاستیکی می‌گذارد (مثل اکسل)
  const coverBodyName = isPlasticBody ? "پلاستیک" : "پلی‌کربنات";
  const uv = p.uv === "5%" ? "5%" : "10%";
  const branchLen = num(p.branchLen, isSpanish ? 5 : 6) || (isSpanish ? 5 : 6); // ورودی B11
  const corridorWIn = num(p.corridorWidth, 5) || 5;
  const INC = Object.assign({ skeleton: true, cover: true, cooling: true, fogger: true, heating: true, materials: true, install: true }, (p.includeSections && typeof p.includeSections === "object") ? p.includeSections : {});
  const inc = (k) => INC[k] !== false;

  /* --- کوریدور معکوس (شیت کوریدور معکوس) --- */
  const coolingKind0 = p.cooling === "fogger" ? "fogger" : (p.cooling === "cooler" ? "cooler" : (p.cooling === "pad" ? "pad" : "none"));
  const corridorActive = length > 45 && p.climate !== "hot-humid" && (coolingKind0 === "pad" || coolingKind0 === "cooler") && p.corridorEnabled !== false;
  const corrHalfLen = corridorActive ? Math.floor((length - corridorWIn) / 2) : length;
  const Leff = corridorActive ? corrHalfLen : length; // طول مؤثر هر نیمه برای متره اصلی
  const realTotalLen = corridorActive ? 2 * corrHalfLen + corridorWIn : length; // B99
  const floorArea = xlRound(realTotalLen * width, 2);
  const corrFactor = corridorActive ? 2 : 1;

  /* --- متره سازه: اسپانیایی / ایرانی --- */
  const sideSp = isSpanish ? 2.5 : 3, midSp = isSpanish ? 5 : 3, archSp = isSpanish ? 2.5 : 3;
  const gate = corridorActive || (isSpanish ? length % 5 === 0 : length % 3 === 0);
  const archGate = corridorActive || length % archSp === 0;
  const sideCount = gate ? 2 * (Leff / sideSp + 1) : 0;
  const midCount = gate ? (bays - 1) * (Leff / midSp + 1) : 0;
  const sideCut = gutter + 0.7;
  const facadeSideCut = xlRound(gutter + geo.P + 0.5, 2);
  const facadeMidCut = xlRound(gutter + geo.Q + 0.5, 2);
  const facadeSideCount = gate ? 2 * 2 * bays * corrFactor : 0;
  const facadeMidCount = gate && facadePosts === 3 ? 2 * bays * corrFactor : 0;
  const archesPerBay = archGate ? Leff / archSp + 1 : 0;
  const archesTotal = archesPerBay * bays * corrFactor;
  const mainArches = archesPerBay >= 5 ? (archesPerBay - 3) / 2 : 0;
  const mainArchesTotal = mainArches * bays * corrFactor;
  const falseArches = archesTotal - mainArchesTotal;
  const mainPosts = sideCount + midCount;
  const halfCols = isSpanish ? Math.max(0, (bays - 1) * Leff / 5) : 0;
  const facadePostsTotal = facadeSideCount + facadeMidCount;
  const purlinLen = Leff + 1;
  const gutterPieces = xlRoundUp(Leff / 5.0) * (bays + 1) * corrFactor;
  const gutterRollM = gutterPieces * 5.1;
  const gutterKg = xlRound(gutterRollM * 0.5 * 2 * 7.85, 1);

  /* --- هندسه کوریدور --- */
  const corrSupportH = xlRound(gutter - 0.24, 4); // قواعد B411
  const corrApex = 2.5; // قواعد B410
  const corrR = corridorActive ? xlRound(Math.pow(corridorWIn / 2, 2) + corrApex * corrApex, 4) / (2 * corrApex) : 0;
  const corrArc = corridorActive ? xlRound(2 * corrR * Math.asin((corridorWIn / 2) / corrR), 4) : 0;
  const corrArchCount = corridorActive ? xlRoundUp(width / archSp) + 1 : 0;
  const corrPiecesPerArch = corridorActive ? Math.max(1, xlRoundUp(corrArc / 3)) : 0;
  const corrArchPieces = corrArchCount * corrPiecesPerArch;
  const corrNodeH = corridorActive ? xlRound((corrApex - corrR) + Math.sqrt(Math.max(0, corrR * corrR - Math.pow(0.239 * corridorWIn - corridorWIn / 2, 2))), 4) : 0;
  const corrVouter = corridorActive ? xlRound(Math.sqrt(Math.pow((0.239 - 0.171) * corridorWIn, 2) + corrNodeH * corrNodeH), 2) : 0;
  const corrVinner = corridorActive ? xlRound(Math.sqrt(Math.pow((0.339 - 0.239) * corridorWIn, 2) + corrNodeH * corrNodeH), 2) : 0;
  const corrCentral1 = corridorActive ? xlRound(Math.sqrt(Math.pow((0.5 - 0.171) * corridorWIn, 2) + corrApex * corrApex), 2) : 0;
  const corrCentral2 = corridorActive ? xlRound(Math.sqrt(Math.pow((0.5 - 0.339) * corridorWIn, 2) + corrApex * corrApex), 2) : 0;
  const corrFacadeLen = corridorActive ? xlRound(corrSupportH + geo.P + 0.5, 2) : 0;
  const corrFacadeCount = corridorActive ? 2 * facadePosts : 0;
  const corrPurlinM = corridorActive ? 3 * (width + 1) : 0;
  const corrGutterPieces = corridorActive ? xlRoundUp(width / 5.0) : 0;
  const corrGutterRollM = corrGutterPieces * 5.1;
  const corrWinLines = corridorActive ? (length >= 50 ? 2 : 1) : 0;
  const corrHalfCols = corridorActive && isSpanish ? (bays - 1) * corrHalfLen / 5 : 0;
  const corrMainSide = corridorActive ? sideCount / corrFactor : 0;
  const corrMainMid = corridorActive ? midCount / corrFactor : 0;
  const corrHolderPairs = corridorActive ? (2 * corrMainSide + 4 * corrMainMid + corrFacadeCount + 4 * corrHalfCols) : 0;
  const corrHeadPlates = corridorActive ? 2 * (corrMainSide + corrMainMid + corrHalfCols) : 0;
  const corrBlockEnds = corridorActive ? 2 * corridorWIn : 0;
  const corrBlockFacing = corridorActive ? 2 * width : 0;

  /* --- پوشش پلاستیک (شیت پوشش) --- */
  /* پوشش در ادامه، بعد از کسورات سرمایش محاسبه می‌شود (شیت پوشش اکسل). */
  const coverLen = corridorActive ? realTotalLen : length; // پوشش B3

  /* --- سیستم سرمایش --- */
  const climate = p.climate === "hot-humid" ? "hot-humid" : "hot-dry";
  let coolingKind = coolingKind0;
  let coolingNote = "";
  if (climate === "hot-humid" && (coolingKind === "pad" || coolingKind === "cooler")) {
    coolingKind = "fogger";
    coolingNote = "در اقلیم گرم‌شرجی فن و فوگر پیشنهاد و قیمت داده شد (فن‌وپد در این اقلیم قیمت داده نمی‌شود).";
  }
  const isPad = coolingKind === "pad" || coolingKind === "cooler";
  const isFogger = coolingKind === "fogger";
  const fanSizeName = String(p.fanSize) === "1.0" ? "۱×۱ متر" : "۱٫۴×۱٫۴ متر";
  const fanCap = String(p.fanSize) === "1.0" ? 21000 : 44000;
  const airflow = xlRound(floorArea * 8 * 10.7639 * 1.69901, 0);
  const fans = isPad ? Math.max(1, xlRoundUp(airflow / fanCap)) : 0;
  const padSpeed = coolingKind === "cooler" ? 0.76 : 1.27;
  const sciPadArea = isPad ? xlRound(airflow / (padSpeed * 3600), 2) : 0;
  const availLen = corridorActive ? 2 * width - 4.4 : width;
  const padHeights = [1, 1.2, 1.5, 1.8, 2];
  const reqPadH = isPad && availLen > 0 ? sciPadArea / availLen : 0;
  let autoPadH = padHeights[padHeights.length - 1];
  for (const h of padHeights) if (h >= reqPadH) { autoPadH = h; break; }
  const padProposalH = isPad && padHeights.includes(num(p.padProposalHeight, 0)) ? num(p.padProposalHeight, 0) : 0;
  const padH = isPad ? (padProposalH || autoPadH) : 0;
  const padLen = isPad ? availLen : 0;
  const padProposals = isPad ? (() => { const idx = padHeights.indexOf(autoPadH); const h2 = idx >= padHeights.length - 1 ? padHeights[Math.max(0, idx - 1)] : padHeights[idx + 1]; const mk = (h) => { const a = xlRound(availLen * h, 2); return { height: h, length: xlRound(availLen, 2), area: a, devPct: sciPadArea > 0 ? xlRound((a - sciPadArea) / sciPadArea * 100, 1) : 0, applied: h === padH }; }; return [mk(autoPadH), mk(h2)]; })() : [];
  const padRealArea = xlRound(padLen * padH, 2);
  const padDevPct = isPad && sciPadArea > 0 ? xlRound((padRealArea - sciPadArea) / sciPadArea * 100, 1) : 0;
  const padWarn = isPad && (Math.abs(padDevPct) > 15 || reqPadH > 2);
  const fanOpenings = isPad ? fans * (String(p.fanSize) === "1.0" ? 1 : 1.96) : 0;
  const roofExhaustCount = isPad && p.roofExhaust && p.roofExhaust !== "none" ? xlRoundUp(0.5 * bays) : 0; // سرمایشی B18: ROUNDUP(B204(0.5)*ورودی B4)
  const roofVentSide = isFogger ? (p.roofVent === "single" ? 1.5 : p.roofVent === "none" ? 0 : 3) : 0; // سرمایشی B45: دوطرفه=2*1.5
  const roofVentLines = isFogger ? bays : 0;
  const roofVentArea = isFogger ? xlRound(roofVentSide * Leff * roofVentLines, 2) : 0; // سرمایشی B48 = B45*B46*B47
  const rollupH = isFogger ? Math.min(num(p.rollupHeight, 1.5) || 1.5, 2) : 0;
  const rollupM = isFogger ? xlRound(rollupH * Leff * 2, 2) : 0;
  const insectOn = isFogger && p.insectNet !== false;
  const insectRolls = insectOn ? xlRoundUp(rollupM / 100) : 0;
  // آب پد
  const padPerM = coolingKind === "cooler" ? 4.1 : 6.2;
  const padDesignFlow = isPad ? xlRound(padLen * padPerM * 1.15, 1) : 0;
  const padBoundary = isPad ? (() => { const A42 = Math.PI * 0.035 * 0.035 / 4, q1 = padPerM * 1.15 / 60000;
    const Lvel = 3 * A42 / q1;
    const kk = (1 / 3) * 0.025 / 0.035 * Math.pow(q1 / A42, 2) / (2 * 9.81);
    const Lpress = Math.pow((5 - 1) / kk, 1 / 3);
    return xlRound(Math.min(Lvel, Lpress), 2); })() : 0;
  const padReinforced = isPad && padLen > padBoundary;
  const padFeedMode = !isPad ? "" : padReinforced ? (padLen > 60 ? "مرکز" : "کنج") : "کنج";
  const padHeaderSize = isPad && padReinforced ? (() => { const ok = (ID) => { const v = ((padDesignFlow / 60000) / 2) / (Math.PI * ID * ID / 4);
    const pr = 1 + (1 / 3) * 0.025 * ((padLen / 2) / ID) * (v * v / (2 * 9.81)); return v <= 3 && pr <= 5; };
    return ok(0.054) ? 63 : 75; })() : 0;
  const padHeaderM = isPad && padReinforced ? xlRound(padLen + 1, 2) : 0;
  const padRisers32 = isPad && padReinforced ? xlRoundUp(padLen / 4) : 0;
  const padDist42M = isPad && !padReinforced ? padLen : 0;
  const padDist32M = isPad && padReinforced ? padLen : 0;
  const padHoles = isPad ? Math.max(1, xlRoundUp(padDesignFlow / 0.55)) : 0;
  const padPVC110M = isPad ? xlRound(padLen + (padReinforced && padFeedMode === "مرکز" ? 0 : 1), 2) : 0;
  const padPVCBranches = isPad ? xlRoundUp(padPVC110M / 6) : 0;
  const padPVCClamps = isPad ? xlRoundUp(padPVC110M / 1) : 0;
  const padHoseOut = isPad ? xlRoundUp(padLen / 2) : 0;
  const padHoseM = xlRound(padHoseOut * 0.5, 2);
  const padGlueCans = isPad ? xlRoundUp(padPVCClamps / 1) : 0;
  const padFrameLowerM = isPad ? padLen : 0, padFrameUpperM = isPad ? padLen : 0;
  const padFrameScrews = isPad ? xlRoundUp(padLen / 0.3) : 0;
  const padFrameKg = isPad ? xlRound(padLen * 3.14 + padLen * 2.355, 1) : 0;
  const padStaticHead = isPad ? xlRound(Math.max(0, 1.0 - 0.1) + 1 + padH + 0.5, 2) : 0;
  const padFriction = isPad ? xlRound((1 / 3) * 0.025 * (padLen / 0.035) * Math.pow((padDesignFlow / 60000) / (Math.PI * 0.035 * 0.035 / 4), 2) / (2 * 9.81), 2) : 0;
  const padTotalHead = isPad ? xlRound(padStaticHead + padFriction + 1 + 0.7, 2) : 0;
  const padHydKW = isPad ? xlRound(9.81 * (padDesignFlow / 60000) * padTotalHead, 3) : 0;
  const padShaftW = isPad ? padHydKW * 1000 / 0.5 : 0;
  const padPumpMotorW = isPad ? xl38StdPower(Math.max(padShaftW, 370)) : 0;
  const padPumpHP = isPad ? xlRound(padPumpMotorW / 735.5, 2) : 0;
  const padOutletInch = isPad ? Math.max(1, Math.min(3, Math.floor((padReinforced ? padHeaderSize : 42) / 25.4))) : 0;
  const padTankWork = isPad ? xlRound(padRealArea * 18, 0) : 0;
  const padTankSizes = [500, 1000, 1500, 2000, 3000, 4000, 5000, 6000, 8000, 10000];
  let padTankSize = 0;
  for (const s of padTankSizes) if (s >= padTankWork) { padTankSize = s; break; }
  if (!padTankSize) padTankSize = xlRoundUp(padTankWork / 1000) * 1000;
  const padTankDims = { 500: "۱٫۰×۱٫۰ / ارتفاع ۱٫۰", 1000: "۱٫۲×۱٫۱ / ارتفاع ۱٫۱", 1500: "۱٫۳۵×۱٫۱۵ / ارتفاع ۱٫۱۵", 2000: "۱٫۵×۱٫۲۵ / ارتفاع ۱٫۲۵", 3000: "۱٫۶×۱٫۴۵ / ارتفاع ۱٫۴۵", 4000: "۱٫۸×۱٫۵ / ارتفاع ۱٫۵", 5000: "۱٫۹×۱٫۶ / ارتفاع ۱٫۶", 6000: "۲٫۰×۱٫۷ / ارتفاع ۱٫۷", 8000: "۲٫۰×۱٫۹ / ارتفاع ۱٫۹", 10000: "۲٫۲×۲٫۰ / ارتفاع ۲٫۰" }[padTankSize] || "ابعاد سفارشی";
  const padFloat = isPad ? (floorArea > 3000 ? "فلوتر برقی" : "فلوتر مکانیکی") : "";
  const padRiserLen = isPad ? xlRound(1.0 + 1 + padH + 0.5, 2) : 0;
  const padRiserClamps = isPad ? xlRoundUp(padRiserLen / 1.5) : 0;
  const padEvapLh = isPad ? xlRound((airflow / 1.69901) / 1000 * 0.05 * 3.78541 * 60, 1) : 0;
  const padDailyAvg = xlRound(padEvapLh * 3.5, 0), padDailyPeak = xlRound(padEvapLh * 6, 0);
  // فوگر
  const circDia = p.circFan === "60" ? "قطر ۶۰" : p.circFan === "40" ? "قطر ۴۰" : "قطر ۵۰";
  const circFlow = circDia === "قطر ۶۰" ? 11000 : circDia === "قطر ۴۰" ? 3920 : 7395;
  const volBasis = xlRound(floorArea * gutter, 0);
  const circFans = isFogger ? Math.max(2, xlRoundUp(volBasis * 20 / circFlow)) : 0;
  const fogPressure = num(p.fogPressure, 100) || 100;
  const fogNozzleMicron = xlOddNum(p.fogNozzle) || 20;
  const fogStationSp = num(p.fogSpacing, 2) || 2;
  const fogDouble = p.fogNozzleSide !== "single";
  const fogLineSp = fogDouble ? 2 * fogStationSp : fogStationSp;
  const fogLines = isFogger ? xlRoundUp(width / fogLineSp) : 0;
  const fogStationsPerLine = isFogger ? xlRoundUp(Leff / fogStationSp) : 0;
  const fogPerStation = fogDouble ? 2 : 1;
  const fogNozzles = isFogger ? fogLines * fogStationsPerLine * fogPerStation : 0;
  const fogNozzleFlow = xlRound(0.12 * Math.sqrt(fogPressure / 100), 3);
  const fogInstalled = xlRound(fogNozzles * fogNozzleFlow, 2);
  const fogBranchM = isFogger ? xlRound(fogLines * Leff, 2) : 0;
  const fogMainM = isFogger ? width : 0;
  const fogChamberAttached = p.fogChamber !== "separate";
  const fogChamberDist = num(p.fogChamberDist, 3) || 3;
  const fogLinkM = isFogger ? (fogChamberAttached ? 3 : Math.max(3, fogChamberDist)) : 0;
  const fogPerLineFlow = isFogger ? xlRound(fogStationsPerLine * fogPerStation * fogNozzleFlow, 2) : 0;
  const fogPipeOk = (flowLmin, lenM, ID, useThird) => { const v = (flowLmin / 60000) / (Math.PI * ID * ID / 4);
    const drop = (useThird ? 1 / 3 : 1) * 0.025 * (lenM / ID) * (v * v / (2 * 9.81)) * 1000 * 9.81 / 100000; return v <= 5 && drop <= 5; };
  const fogBranchSize = !isFogger ? 0 : (fogPipeOk(fogPerLineFlow, Leff, 0.0062, true) ? 8 : fogPipeOk(fogPerLineFlow, Leff, 0.0078, true) ? 10 : 12);
  const fogMainSize = !isFogger ? 0 : (fogPipeOk(fogInstalled, width, 0.0128, false) ? 16 : fogPipeOk(fogInstalled, width, 0.016, false) ? 20 : 25);
  const fogBranchRolls = isFogger ? xlRoundUp(fogBranchM / 50) : 0;
  const fogMainRolls = isFogger ? xlRoundUp(fogMainM / 50) : 0;
  const fogLinkRolls = isFogger ? xlRoundUp(fogLinkM / 50) : 0;
  const fogStations = isFogger ? fogLines * fogStationsPerLine : 0;
  const fogHangersBranch = isFogger ? xlRoundUp((fogBranchM + fogMainM + fogLinkM) / 3) : 0;
  const fogPumpChoice = p.fogPump === "13.5" ? "13.5" : p.fogPump === "20" ? "20" : "auto";
  const fogRatedFlow = fogPumpChoice === "13.5" ? 13.5 : 20;
  const fogRatedP = 200;
  const fogPumpMotorW = fogPumpChoice === "13.5" ? 5500 : xl38StdPower(fogRatedP * fogRatedFlow / 600 / 0.7 * 1000);
  const fogPumpHP = xlRound(fogPumpMotorW / 735.5, 1);
  const fogZones = isFogger ? Math.max(1, xlRoundUp(fogInstalled * 1.2 / fogRatedFlow)) : 0;
  const fogZoneFlow = isFogger && fogZones ? xlRound(fogInstalled / fogZones * 1.2, 2) : 0;
  const fogNozzlesPerZone = isFogger && fogZones ? xlRoundUp(fogNozzles / fogZones) : 0;
  const fogWorkP = xlRound(fogPressure + 1.5, 1);
  const fogHydKW = isFogger ? xlRound(fogWorkP * fogInstalled / 600, 3) : 0;
  const fogShaftW = isFogger ? fogHydKW * 1000 / 0.7 : 0;
  const fogMarketMotorW = isFogger ? xl38StdPower(Math.max(fogShaftW, 370)) : 0;
  const fogHousingsPerStage = isFogger ? Math.max(1, xlRoundUp(fogZoneFlow / 60)) : 0;
  const fogElements = isFogger ? 2 * fogHousingsPerStage : 0;
  const fogDailyAvg = isFogger ? xlRound(fogInstalled * 0.25 * num(p.fogAvgHours, 3.5) * 60, 0) : 0;
  const fogDailyPeak = isFogger ? xlRound(fogInstalled * 0.25 * num(p.fogPeakHours, 6) * 60, 0) : 0;
  const fogTankOn = isFogger && p.fogTank !== false;
  const fogTankWork = fogTankOn ? xlRound(fogDailyPeak * (num(p.fogStorageDays, 2) || 2) * 1.2, 0) : 0;
  let fogTankSize = 0;
  for (const s of padTankSizes) if (s >= fogTankWork) { fogTankSize = s; break; }
  if (fogTankOn && !fogTankSize) fogTankSize = xlRoundUp(fogTankWork / 1000) * 1000;
  const fogTankPipeM = fogTankOn ? xlRound(2 + (fogChamberAttached ? 0 : Math.max(0, fogChamberDist - 3)), 2) : 0;
  const fogMonthly = xlRound(fogDailyPeak * 30, 0);
  const fogSeason = xlRound(fogDailyPeak * (num(p.fogHotDays, 90) || 90), 0);
  // کسرها از پوشش
  const deductRearFacade = isPad ? padRealArea : 0;
  const deductFrontFacade = isPad ? fanOpenings : 0;
  const deductRoof = xlRound(roofVentArea + (isPad ? roofExhaustCount * 1 : 0), 2);
  const deductWalls = isFogger ? rollupM : 0;

  /* --- پوشش (شیت پوشش اکسل v38): پلاستیک دو فهرست + پلی‌کربنات بدنه با نقشه برش --- */
  const plasticCustom = floorArea > 1000; // پوشش B6: آستانه ۱۰۰۰ مترمربع زیربنا
  const plasticRoofW = Math.max(0, archLen - (bays > 0 ? deductRoof / bays / Math.max(coverLen + 1, 0.0001) : 0)); // B19
  const plasticFacadeW = isPlasticBody ? Math.max(0, gutter + 2.5 - 1 + 0.5 - (deductRearFacade + deductFrontFacade) / Math.max(width, 0.0001)) : 0; // B20
  const plasticWallW = isPlasticBody ? Math.max(0, gutter - 1 + 0.5 - deductWalls / 2 / Math.max(corridorActive ? 2 * corrHalfLen : length, 0.0001)) : 0; // B21
  const plasticRoofL = corridorActive ? corrHalfLen + 1 : coverLen + 1; // C19
  const plasticFacadeL = width; // C20
  const plasticWallL = corridorActive ? corrHalfLen : coverLen; // C21
  const plasticRoofTotalLen = bays * plasticRoofL; // E19
  const plasticFacadeTotalLen = (isPlasticBody ? (corridorActive ? 4 : 2) : 0) * plasticFacadeL; // E20
  const plasticWallTotalLen = (isPlasticBody ? 2 : 0) * plasticWallL; // E21
  const plasticListCalc = (pieceW, totalLen, pieceL, buyW, buyL) => {
    if (!(totalLen > 0)) return { width: 0, len: 0, rolls: 0, area: 0, valid: true };
    if (!(pieceW > 0) || !(pieceL > 0) || !(buyW > 0) || !(buyL > 0) || pieceL > buyL + 1e-9) return { width: 0, len: 0, rolls: 0, area: 0, valid: false };
    const strips = Math.floor(buyW / pieceW + 1e-9); // INT عرض رول ÷ عرض قطعه
    if (strips < 1) return { width: 0, len: 0, rolls: 0, area: 0, valid: false };
    // هر قطعه باید یکپارچه داخل رول جا شود؛ جمع طول به تنهایی پرت انتهای رول را لحاظ نمی‌کند.
    const pieces = xlRoundUp(totalLen / pieceL);
    const piecesPerStrip = Math.floor(buyL / pieceL + 1e-9);
    const rolls = xlRoundUp(pieces / (strips * piecesPerStrip));
    return { width: buyW, len: buyL, rolls, area: xlRound(rolls * buyW * buyL, 2), valid: true };
  };
  const plasticBestMarket = (pieceW, totalLen, pieceL) => {
    if (!(totalLen > 0)) return { width: 0, len: 0, rolls: 0, area: 0, valid: true };
    const buyL = plasticCustom ? pieceL : 50;
    let best = null;
    for (const mw of [8, 10, 11, 12]) { // قواعد B168:B171
      const cand = plasticListCalc(pieceW, totalLen, pieceL, mw, buyL);
      if (cand.area > 0 && (!best || cand.area < best.area)) best = cand;
    }
    return best || { width: 0, len: 0, rolls: 0, area: 0, valid: false };
  };
  const roofPlasticOn = !roofIsPoly;
  const pList1Roof = roofPlasticOn ? plasticListCalc(plasticRoofW, plasticRoofTotalLen, plasticRoofL, rollWidth, plasticCustom ? plasticRoofL : 50) : { width: 0, len: 0, rolls: 0, area: 0, valid: true };
  const pList1Facade = plasticListCalc(plasticFacadeW, plasticFacadeTotalLen, plasticFacadeL, rollWidth, plasticCustom ? plasticFacadeL : 50);
  const pList1Wall = plasticListCalc(plasticWallW, plasticWallTotalLen, plasticWallL, rollWidth, plasticCustom ? plasticWallL : 50);
  const pList2Roof = roofPlasticOn ? plasticBestMarket(plasticRoofW, plasticRoofTotalLen, plasticRoofL) : { width: 0, len: 0, rolls: 0, area: 0, valid: true };
  const pList2Facade = plasticBestMarket(plasticFacadeW, plasticFacadeTotalLen, plasticFacadeL);
  const pList2Wall = plasticBestMarket(plasticWallW, plasticWallTotalLen, plasticWallL);
  const plasticTotal1 = xlRound(pList1Roof.area + pList1Facade.area + pList1Wall.area, 2);
  const plasticTotal2 = xlRound(pList2Roof.area + pList2Facade.area + pList2Wall.area, 2);
  const plasticValid1 = [pList1Roof, pList1Facade, pList1Wall].every(x => x.valid);
  const plasticValid2 = [pList2Roof, pList2Facade, pList2Wall].every(x => x.valid);
  const plasticListUsed = plasticValid2 && (!plasticValid1 || plasticTotal2 < plasticTotal1) ? 2 : plasticValid1 ? 1 : 0;
  const plasticEmpty = { width: 0, len: 0, rolls: 0, area: 0, valid: false };
  const plasticSections = plasticListUsed === 0 ? { roof: plasticEmpty, facade: plasticEmpty, wall: plasticEmpty } : plasticListUsed === 2
    ? { roof: pList2Roof, facade: pList2Facade, wall: pList2Wall }
    : { roof: pList1Roof, facade: pList1Facade, wall: pList1Wall };
  const plasticBuyArea = xlRound(plasticSections.roof.area + plasticSections.facade.area + plasticSections.wall.area, 2);
  const plasticRoofBuyArea = plasticSections.roof.area;
  const plasticKg = xlRound(plasticBuyArea * 0.2068, 1); // B15 = 220/1e6 × 940
  const corrPlasticArea = corridorActive && isPlasticBody ? xlRound(width * corrArc + 2 * corridorWIn * (corrSupportH - 1 + 0.5) + 2 * width * (corrSupportH - 1 + 0.5), 2) : 0; // کوریدور B39+B40
  const corrPolyArea = corridorActive && !isPlasticBody ? xlRound(width * corrArc + 2 * corridorWIn * (corrSupportH - 1) + 2 * width * (corrSupportH - 1), 2) : 0; // B42
  const corrPolySheets = corrPolyArea > 0 ? xlRoundUp(corrPolyArea / 12.6) : 0; // B43

  /* پلی‌کربنات بدنه: نوارها، نقشه برش نزولی مدل ۱ و بازیافت پرت مدل ۲ (پوشش ردیف ۶۳ به بعد) */
  const polyModel = p.polyModel === "withWaste" ? "با استفاده از پرت" : "بدون استفاده از پرت";
  const polyHeight = isPlasticBody ? 0 : gutter - 1; // B64
  let polyNetArea = 0, polyRawArea = 0, polySheetsNoWaste = 0, polySheetsWithWaste = 0, polySheets = 0, polyBuyArea = 0;
  let polyPassM = 0, polyPassBranches = 0, polyPassScrews = 0, polyHVertM = 0, polyHMandatoryM = 0, polyHRecycledM = 0, polyHTotalM = 0, polyHBranches = 0;
  let polyFM = 0, polyFBranches = 0, polyRivets = 0, polyAngleM = 0, polyAngleBranches = 0, polyAngleScrews = 0;
  let polyStripM = 0, polyStripBranches = 0, polyStripScrews = 0, polyTapeM = 0, polyTapeRolls = 0, polySBest = 0;
  if (!isPlasticBody && polyHeight > 0) {
    const Rg = geo.R, Ng = geo.N, Og = geo.O, xg = geo.x;
    const arcAreaV67 = span * 2.5 / 2 + Rg * Rg * (2 * xg - Math.sin(2 * xg)); // V67
    const V68 = span * polyHeight + arcAreaV67; // V68
    const padStripEq = V68 > 0 ? xlRound(padRealArea / V68, 4) : 0; // سرمایشی B12
    const ALstrip = Math.min(bays, Math.max(0, padStripEq));
    const AJstrip = Math.max(0, bays - (V68 > 0 ? fanOpenings / V68 : 0));
    const AMstrip = Math.max(0, bays - ALstrip);
    const AAfacade = AJstrip + AMstrip;
    const edgeH = (x) => Og + Math.sqrt(Math.max(0, Rg * Rg - Math.pow(Math.min(x, span - x) - Ng, 2)));
    const roundUp2 = (v) => Math.ceil(v * 100 - 1e-7) / 100;
    const strips = [];
    for (let i = 0; i < 5; i++) {
      const W = i * 2.1, X = Math.min(span, (i + 1) * 2.1), Y = xlRound(Math.max(0, X - W), 4);
      let Z = 0;
      if (Y > 0) {
        const centerTerm = (W < span / 2 && span / 2 < X) ? 2.5 : 0;
        const crownTerm = (Ng < span / 2 && ((W < Ng && Ng < X) || (W < span - Ng && span - Ng < X))) ? Og + Rg : 0;
        Z = roundUp2(polyHeight + Math.max(edgeH(W), edgeH(X), centerTerm, crownTerm));
      }
      strips.push({ type: i + 1, Y, Z, AA: Y > 0 ? AAfacade : 0 });
    }
    const wallRem = xlRound(coverLen - Math.floor(coverLen / 2.1 + 1e-6) * 2.1, 4);
    const Y77 = wallRem < 0.001 ? 0 : wallRem;
    const AA76 = deductWalls <= 0 ? 2 * Math.floor(coverLen / 2.1 + 1e-6) : Math.max(0, xlRoundUp(2 * coverLen * Math.max(0, polyHeight - rollupH) / (2.1 * polyHeight)));
    const AA77 = Y77 <= 0 ? 0 : (deductWalls <= 0 ? 2 : Math.max(0, xlRoundUp(2 * Y77 * Math.max(0, polyHeight - rollupH) / (2.1 * polyHeight))));
    strips.push({ type: 6, Y: 2.1, Z: polyHeight, AA: AA76 });
    strips.push({ type: 7, Y: Y77, Z: Y77 > 0 ? polyHeight : 0, AA: AA77 });
    let sumYZ = 0;
    strips.slice(0, 5).forEach((s) => { sumYZ += s.Y * s.Z; });
    let AN78 = 0;
    strips.slice(0, 5).forEach((s) => { if (ALstrip > 0 && sumYZ > 0) AN78 += ALstrip * s.Y * s.Z * (V68 / sumYZ); });
    polyNetArea = xlRound(2 * bays * V68 + 2 * coverLen * polyHeight - AN78 - fanOpenings - deductWalls, 2); // V69 = B65
    strips.forEach((s) => {
      s.AB = s.Y > 0 ? Math.floor(2.1 / s.Y + 1e-6) : 0;
      s.AC = (s.AA > 0 && s.AB > 0) ? xlRoundUp(s.AA / s.AB) : 0;
      s.AD = s.AA * s.Y * s.Z;
      const fullK = (s.AC > 0 && s.Z > 6 + 1e-6) ? Math.floor((s.Z - 1e-6) / 6) : 0;
      s.AF = s.AC * fullK;
      s.AG = s.Z <= 0 ? 0 : (s.Z > 6 + 1e-6 ? xlRound(s.Z - fullK * 6, 2) : s.Z);
      s.AH = (s.AA > 0 && s.Z > 6 + 1e-6) ? s.AA * s.Y * fullK : 0;
    });
    const AF78 = strips.reduce((a, s) => a + s.AF, 0);
    const AH78 = strips.reduce((a, s) => a + s.AH, 0);
    polyRawArea = xlRound(strips.reduce((a, s) => a + s.AD, 0), 2); // B66
    const packSheetsExcel = (groups) => {
      const gs = groups.filter((g) => g.h > 0 && g.count > 0).sort((a, b) => (b.h + (8 - b.type) * 1e-6) - (a.h + (8 - a.type) * 1e-6));
      const rem = gs.map((g) => g.count);
      const sheets = [];
      let guard = 0;
      while (rem.some((r) => r > 0) && guard++ < 600) {
        let used = 0; const pieces = [];
        for (let i = 0; i < gs.length; i++) {
          if (rem[i] <= 0) continue;
          const take = Math.min(rem[i], Math.max(0, Math.floor((6 - used + 1e-6) / gs[i].h)));
          if (take > 0) { for (let k = 0; k < take; k++) pieces.push({ h: gs[i].h, type: gs[i].type }); used = xlRound(used + take * gs[i].h, 6); rem[i] -= take; }
        }
        if (!pieces.length) break;
        sheets.push({ pieces, tail: xlRound(6 - used, 4) });
      }
      return sheets;
    };
    const packed1 = packSheetsExcel(strips.map((s) => ({ h: s.AG, count: s.AC, type: s.type })));
    polySheetsNoWaste = AF78 + packed1.length; // V91
    /* مدل ۲: ظرفیت پرت کنار نوار + بازیافت دم‌پرت طولی */
    const Z77 = strips[6].Z;
    strips.slice(0, 5).forEach((s) => {
      if (Y77 <= 0 || AA77 <= 0 || s.Z < Z77 - 1e-6 || s.AB <= 0 || s.AA <= 0) { s.AQ = 0; return; }
      const remW = (AAfacade % s.AB);
      s.AQ = Math.floor(AAfacade / s.AB) * Math.floor((2.1 - s.AB * s.Y + 1e-6) / Y77) + (remW > 1e-9 ? Math.floor((2.1 - remW * s.Y + 1e-6) / Y77) : 0);
    });
    const AQ78sum = strips.slice(0, 5).reduce((a, s) => a + (s.AQ || 0), 0);
    const AB77 = Y77 > 0 ? Math.floor(2.1 / Y77 + 1e-6) : 0;
    const AC77v = strips[6].AC;
    const AR77 = (AA77 <= 0 || AB77 <= 0) ? 0 : (xlRoundUp(Math.max(0, AA77 - AQ78sum) / AB77) < AC77v ? Math.min(AA77, AQ78sum) : 0);
    strips.forEach((s) => {
      const ar = s.type === 7 ? AR77 : 0;
      s.AS = Math.max(0, s.AA - ar);
      s.AT = (s.AS > 0 && s.AB > 0) ? xlRoundUp(s.AS / s.AB) : 0;
      s.AU = (s.AT > 0 && s.Z > 6 + 1e-6) ? s.AT * Math.floor((s.Z - 1e-6) / 6) : 0;
    });
    const AU78 = strips.reduce((a, s) => a + s.AU, 0);
    const packed2 = packSheetsExcel(strips.map((s) => ({ h: s.AG, count: s.AT, type: s.type })));
    const sheetType = (pieces) => {
      if (pieces.length === 1 && pieces[0].type === 7) return "A";
      if (pieces.length === 1 && pieces[0].type === 6) return "B";
      if (pieces.length === 2 && pieces[0].type === 6 && pieces[1].type === 6) return "C";
      return "O";
    };
    const NB = packed2.filter((sh) => sheetType(sh.pieces) === "B").length;
    const NA = packed2.filter((sh) => sheetType(sh.pieces) === "A").length;
    const NC = packed2.filter((sh) => sheetType(sh.pieces) === "C").length;
    const tails = packed2.filter((sh) => sheetType(sh.pieces) === "O" && sh.tail >= 0.3 - 1e-6).map((sh) => sh.tail).sort((a, b) => b - a);
    const BG66v = Math.max(0, xlRound(6 - polyHeight, 4));
    const BG67v = tails.length;
    const BG68v = tails.filter((t) => t > BG66v + 1e-6).length;
    for (let sTry = 1; sTry <= 120; sTry++) {
      const bB = Math.min(sTry, NB), bA = Math.min(Math.max(0, sTry - NB), NA), bC = Math.min(Math.max(0, sTry - NB - NA), NC);
      const BJ = bB + bA + 2 * bC;
      const BK = BG66v >= 0.3 - 1e-6 ? (NB - bB) + (NA - bA) : 0;
      if (sTry > NB + NA + NC || BJ === 0 || BJ > BK + BG67v) continue;
      let BL = 0;
      if (BJ <= BG68v) BL = tails[BJ - 1] || 0;
      else if (BJ <= BG68v + BK) BL = BG66v;
      else BL = tails[BJ - 1] || 0;
      if (!(BL > 0) || polyHeight <= 0.3) continue;
      const BM = xlRound(polyHeight - Math.min(BL, polyHeight - 0.3), 4);
      if (!(BM > 0)) continue;
      let BN = 0;
      if (BG66v >= 0.3 - 1e-6) BN += Math.max(0, BG68v + BK - Math.max(BJ, BG68v)) * Math.floor((BG66v + 1e-6) / BM);
      const startIdx = Math.min(BJ, BG68v) + Math.max(0, BJ - BG68v - BK);
      for (let ti = startIdx; ti < tails.length; ti++) BN += Math.floor((tails[ti] + 1e-6) / BM);
      if (BN >= BJ) polySBest = sTry;
    }
    const BG71v = Math.min(polySBest, NB);
    const BG72v = Math.min(Math.max(0, polySBest - NB), NA);
    const BG73v = Math.min(Math.max(0, polySBest - NB - NA), NC);
    const BG69v = strips[6].AS * Y77;
    const BG75v = xlRound(BG72v * BG69v + (BG71v + 2 * BG73v) * 2.1, 4);
    const BG76v = xlRound(2 * BG75v, 4);
    polySheetsWithWaste = Math.max(0, AU78 + packed2.length - polySBest); // BG78
    polyHRecycledM = polyModel === "با استفاده از پرت" ? BG75v : 0;
    /* درزهای پروفیل H آلومینیوم (ردیف ۸۱ تا ۸۸) */
    let Y88 = AH78;
    for (let i = 1; i <= 4; i++) {
      const x = i * 2.1;
      if (x >= span - 0.0001) continue;
      const W = roundUp2(polyHeight + edgeH(x));
      Y88 += W * (AJstrip + Math.min(AMstrip, AMstrip));
    }
    Y88 += polyHeight * 2 * Math.max(0, bays - 1);
    Y88 += polyHeight * 2 * Math.max(0, xlRoundUp(coverLen / 2.1 - 1e-6) - 1);
    polyHVertM = xlRound(Y88, 2);
    polyHTotalM = xlRound(polyModel === "با استفاده از پرت" ? Y88 + BG75v : Y88, 2); // E78
    polyHBranches = xlRoundUp(polyHTotalM / 6);
    polyPassM = 2 * (coverLen + width); // E76
    polyPassBranches = xlRoundUp(polyPassM / 5);
    polyPassScrews = xlRoundUp(polyPassM / 0.5);
    polyFM = 2 * coverLen; // E79
    polyFBranches = xlRoundUp(polyFM / 5);
    polyRivets = xlRoundUp(polyFM / 0.4);
    polyAngleM = 4 * polyHeight + 2 * bays * archLen; // E81
    polyAngleBranches = xlRoundUp(polyAngleM / 6);
    polyAngleScrews = xlRoundUp(polyAngleM / 0.5);
    const rowsHU2 = 3 + (gutter === 5 ? 1 : 0);
    const profileBranch2 = isSpanish ? 5 : 6;
    const d31 = xlRoundUp(length * 2 * rowsHU2 / profileBranch2);
    const d32 = xlRoundUp(width * 2 * corrFactor * rowsHU2 / profileBranch2);
    const d33 = xlRoundUp(xl38SpacedWidth(span, 1 / 3) * 2 * corrFactor * bays / profileBranch2);
    const d34 = xlRoundUp(xl38SpacedWidth(span, 2 / 3) * 2 * corrFactor * bays / profileBranch2);
    polyStripM = (d31 + d32 + d33 + d34) * profileBranch2; // E83 = جمع E31:E34 لیست خرید
    polyStripBranches = xlRoundUp(polyStripM / 3);
    polyStripScrews = xlRoundUp(polyStripM / 0.5);
    const AL78v = ALstrip * 5;
    const AN79v = AL78v <= 0 ? 0 : xlRound(2 * ALstrip * strips.slice(0, 5).reduce((a, s) => a + s.Y, 0), 4);
    const BG88tape = xlRound(2 * width + 2 * bays * archLen + 4 * coverLen + 2 * AH78 - AN79v, 4);
    polyTapeM = xlRound(polyModel === "با استفاده از پرت" ? BG88tape + BG76v : BG88tape, 2); // E85
    polyTapeRolls = xlRoundUp(polyTapeM / 50);
  }
  polySheets = polyModel === "با استفاده از پرت" ? polySheetsWithWaste : polySheetsNoWaste;
  if (!isPlasticBody && polySheets > 0) polySheets = Math.max(1, polySheets);
  polyBuyArea = xlRound(polySheets * 2.1 * 6, 2);

  /* --- گرمایش (شیت سیستم گرمایشی) --- */
  const heatingKind = p.heating === "none" ? "none" : p.heating === "unit" ? "unit" : p.heating === "radiant" ? "radiant" : p.heating === "jet" ? "jet" : "furnace";
  const heatIsFurnace = heatingKind === "furnace";
  const heatDesignT = num(p.outdoorTemp, -15);
  const heatIndoor = num(p.indoorTemp, 18);
  const heatDT = heatIndoor - heatDesignT;
  const heatU = isPlasticBody ? 6.2 : 3.4; // گرمایشی B26: فقط بر اساس پوشش بدنه ورودی B12
  const heatRoofArea = xlRound(archLen * bays * realTotalLen, 2); // B13 = B12×B9×B7
  const heatBodyH = gutter - 1;
  const heatWallsArea = xlRound(2 * realTotalLen * heatBodyH, 2); // B15
  const heatFacadeArea = xlRound(2 * (width * heatBodyH + bays * (archLen * 2.5 / 2 - 2.5)), 2); // B16 بدون ضریب کوریدور
  const heatCoverArea = xlRound(heatRoofArea + heatWallsArea + heatFacadeArea, 2);
  const heatMeanH = gutter + 1.25;
  const heatVolume = xlRound(floorArea * heatMeanH, 0); // گرمایشی B20: گردکردن به مترمکعب صحیح
  const heatCoverKW = xlRound(heatU * heatCoverArea * heatDT / 1000, 2);
  const heatInfilKW = xlRound(1800 * heatVolume * heatDT / 3600000, 2);
  const heatTotalKW = xlRound((heatCoverKW + heatInfilKW) * 1.1, 2);
  const heatKcal = xlRound(heatTotalKW * 860, 0);
  const heatEff = 0.77; // قواعد ثابت B341 برای هر دو ظرفیت
  const furnaceCapSel = num(p.furnaceCap, 300000) >= 300000 ? 300000 : 250000;
  const heatUnitOut = xlRound(furnaceCapSel * heatEff, 0);
  const heatCount = heatIsFurnace ? Math.max(1, xlRoundUp(heatKcal / heatUnitOut)) : 0;
  const heatRequiredOut = heatIsFurnace ? xlRound(heatKcal / 0.77, 0) : 0;
  const heatAirPerFurnace = heatIsFurnace ? xlRound(heatUnitOut / 860 * 3600 / (1.2 * 1.006 * 30), 0) : 0;
  const heatFanFlow = furnaceCapSel >= 300000 ? 21360 : 17000;
  const heatFanMotor = furnaceCapSel >= 300000 ? 4 : 2.2;
  const heatFanOK = heatIsFurnace ? (heatFanFlow >= heatAirPerFurnace ? "کافی" : "هشدار: فن کاتالوگ کمتر از هوای لازم است") : "";
  const chimneyDia = furnaceCapSel >= 300000 ? 30 : 25;
  const chimneyLen = xlRound(gutter + 2.5 + 1 + 2, 2);
  const chimneyM = heatIsFurnace ? xlRound(heatCount * chimneyLen, 2) : 0;
  const chimneyElbows = heatIsFurnace ? heatCount * 2 : 0;
  const ductOn = heatIsFurnace && p.heatDistribution !== "direct";
  const ductBranches = ductOn ? heatCount : 0;
  const ductM = ductOn ? xlRound(ductBranches * realTotalLen, 2) : 0; // گرمایشی B55 = B54×B7
  const ductDia = ductOn && ductBranches > 0 ? Math.round(Math.sqrt(4 * (heatCount * heatAirPerFurnace / Math.max(ductBranches, 1)) / 3600 / (Math.PI * 6)) * 1000) : 0; // B56
  const ductHangers = ductOn ? xlRoundUp(ductM / 3) : 0;
  const fuelName = p.fuel === "diesel" ? "گازوئیل" : "گاز طبیعی";
  const fuelPer = heatIsFurnace ? xlRound(heatUnitOut / 8500, 2) : 0;
  const fuelHourlyTotal = xlRound(fuelPer * heatCount, 2);
  const fuelDailyAvg = xlRound(fuelHourlyTotal * (num(p.heatAvgHours, 10) || 10) * 0.6, 2); // B70 با ۲ رقم اعشار
  const fuelSeason = xlRound(fuelDailyAvg * (num(p.coldDays, 120) || 120), 0);
  const heatThumb = xlRoundUp(floorArea / 500);
  const burnerName = furnaceCapSel >= 300000 ? "GNG 90-3" : "GNG 90-2";

  /* --- مصالح و فونداسیون (شیت مصالح) --- */
  const mainHoleVol = 0.7 * 0.7 * 0.8;
  const facadeHoleVol = 0.5 * 0.5 * 0.6;
  const facadeHoleCount = facadePostsTotal + corrFacadeCount;
  const mainHoleTotal = xlRound(mainPosts * mainHoleVol, 3);
  const facadeHoleTotal = xlRound(facadeHoleCount * facadeHoleVol, 3);
  const concreteMode = p.concrete === "site" ? "site" : "ready";
  const cement350 = 350, sandPerM3 = 700, gravelPerM3 = 1150, waterPerM3 = 175;
  const siteMainVol = concreteMode === "site" ? mainHoleTotal : 0;
  const readyM3 = concreteMode === "ready" ? mainHoleTotal : 0;
  const siteCementKg = xlRound((siteMainVol + facadeHoleTotal) * cement350, 0);
  const siteSandKg = xlRound((siteMainVol + facadeHoleTotal) * sandPerM3, 0);
  const siteGravelKg = xlRound((siteMainVol + facadeHoleTotal) * gravelPerM3, 0);
  const siteWaterL = xlRound((siteMainVol + facadeHoleTotal) * waterPerM3, 0);
  const perimeter = 2 * (realTotalLen + width) + (corridorActive ? 2 * width : 0);
  const blockCourses = xlRoundUp(1 / (0.19 + 0.02));
  const blockCourseH = 0.19 + 0.02;
  const realBlockH = xlRound(blockCourses * 0.19, 2);
  const blocksPerCourse = xlRoundUp(perimeter / (0.38 + 0.02));
  const blocksTotal = blocksPerCourse * blockCourses;
  const mortarGross = xlRound(perimeter * realBlockH * 0.19, 3);
  const mortarNet = xlRound(Math.max(0, mortarGross - blocksTotal * 0.38 * 0.19 * 0.19), 3);
  const mortarCementKg = xlRound(mortarNet * 360, 0);
  const mortarSandKg = xlRound(mortarNet * 1500, 0);
  const plasterArea = xlRound(2 * perimeter * realBlockH, 2);
  const plasterVol = xlRound(plasterArea * 0.015, 3);
  const plasterCementKg = xlRound(plasterVol * 360, 0);
  const plasterSandKg = xlRound(plasterVol * 1500, 0);
  const cementTotalKg = siteCementKg + mortarCementKg + plasterCementKg;
  const cementBags = xlRoundUp(cementTotalKg / 50);
  const washedSandKg = siteSandKg + mortarSandKg + plasterSandKg;
  const concreteSandKg = siteSandKg;

  /* --- اتصال پروفیل و بست‌ها (اتصال پروفیل + نقشه برش ورق) --- */
  const rowsHU = (isPlasticBody ? 4 : 3) + (gutter === 5 ? 1 : 0);
  const profileBranch = isSpanish ? 5 : 6;
  const connB = [], connC = [];
  for (let k = 1; k <= 60; k++) {
    const A = profileBranch * k;
    connB.push(A < Leff ? (Math.abs(A / sideSp - Math.round(A / sideSp)) < 1e-6 ? 0 : 1) : 0);
    connC.push(A < width ? (Math.abs(A * (facadePosts + 1) / span - Math.round(A * (facadePosts + 1) / span)) < 1e-6 ? 0 : 1) : 0);
  }
  const connSum = connB.reduce((a, b) => a + b, 0) + connC.reduce((a, b) => a + b, 0);
  const profileConnectors = 2 * rowsHU * connSum + 2 * bays * (xlRoundUp(xl38SpacedWidth(span, 1 / 3) / profileBranch) - 1 + xlRoundUp(xl38SpacedWidth(span, 2 / 3) / profileBranch) - 1);
  const wallClampsMain = rowsHU * (2 * (corridorActive ? 2 * (corrHalfLen / sideSp + 1) : length / sideSp + 1) + 2 * (bays + 1));
  const wallClampsFacade = rowsHU * 2 * bays * facadePosts;
  const wallClampsFacadeExtra = facadePosts === 2 ? rowsHU * 2 * bays * 2 : 0;
  const wallClampsFacadeTotal = wallClampsFacade + wallClampsFacadeExtra;
  const sqWashers = 2 * (wallClampsMain + wallClampsFacadeTotal);
  const hWallBranches = xlRoundUp(Leff * 2 * rowsHU / profileBranch);
  const hFacadeBranches = xlRoundUp(width * 2 * corrFactor * rowsHU / profileBranch);
  const hArchBranches = xlRoundUp(xl38SpacedWidth(span, 1 / 3) * 2 * corrFactor * bays / profileBranch) + xlRoundUp(xl38SpacedWidth(span, 2 / 3) * 2 * corrFactor * bays / profileBranch);
  const profileHUM = xlRound((hWallBranches + hFacadeBranches + hArchBranches) * profileBranch, 2);
  const springBranches = isPlasticBody ? xlRoundUp((2 * bays * archLen + 2 * Leff) / 2) : xlRoundUp(2 * bays * archLen / 2);
  const lockinkArchM = 2 * bays * archLen * corrFactor;
  const lockinkWallM = isPlasticBody ? 2 * Leff * corrFactor : 0;
  const lockinkM = xlRound(lockinkArchM + lockinkWallM, 2);
  const lockinkBranches = xlRoundUp(lockinkM / 5);
  const lockinkKg = xlRound(lockinkM * 0.055 * 1 * 7.85, 1);
  const springLockM = xlRound(2 * bays * archLen + (isPlasticBody ? 2 * Leff : 0), 2);
  const selfDrillScrews = xlRoundUp(lockinkM / 0.2);
  const plasticTiePieces = isPlasticBody ? Math.round(((bays - 1) * xlRoundUp(Leff / 5.0) * 6 + 2 * xlRoundUp(Leff / 5.0) * 3) * 0.05 * 20) : 0;
  const tiePipeBranches = isPlasticBody ? xlRoundUp((2 + 2 * (bays - 1)) * (Leff + 1) / 6) : 0;
  const tiePipeM = tiePipeBranches * 6;
  const tiePipeKg = xlRound(tiePipeM * 1.48, 1);
  const flanges = isPlasticBody ? 2 * (2 + 2 * (bays - 1)) : 0;
  const endcapSheets = xlRoundUp(2 * (bays + 1) / Math.max(1, Math.floor(1 / 0.3) * Math.floor(2 / 0.25)));
  const headPlateSheets = xlRoundUp((2 * (sideCount + midCount) + 2 * (sideCount + midCount) * 7 + 2 * archesTotal) / Math.max(1, Math.floor(1 / 0.25) * Math.floor(2 / 0.2)));
  const crownClamps = archesTotal;
  const lamp6Count = archesTotal * (2 + (span === 9.6 ? 2 : 0)) + 4 * bays + 2 * bays * 2 * 2;
  const lamp4Count = archesTotal * (5 + 2) + (span >= 9 ? 2 * bays : 0);
  const crimp42Count = archesTotal * 2;
  const crimp6Count = archesTotal * 2 * 2;
  const crimp3Count = archesTotal * 2 * 2;
  const crimpBolts = crimp42Count * 2 + crimp6Count * 2 + crimp3Count * 2;
  const sheetCutPieces: any[] = [
    { name: "بست یو بادبند پایه اصلی", lenCm: xlRound((gutterRow[0] === "90×90×2" ? 0.9 : 0.8) * 100 + 2 * 13, 1), wCm: 8, count: 4 * 4 + 4 + 6 * (isSpanish ? 2 * (bays - 1) : 0) },
    { name: "بست یو بادبند پایه نما", lenCm: xlRound(parseFloat(mainColSpec) * 100 / 10 + 2 * 13, 1), wCm: 8, count: 4 },
    { name: "بست لامپی ۶", lenCm: 28, wCm: 3.5, count: lamp6Count },
    { name: "بست کرپی ۶", lenCm: 23, wCm: 2.5, count: crimp6Count },
    { name: "بست لامپی ۴", lenCm: 22, wCm: 3.5, count: lamp4Count },
    { name: "بست کرپی ۴۲", lenCm: 16, wCm: 3, count: crimp42Count },
    { name: "بست کرپی ۳", lenCm: 14, wCm: 2.5, count: crimp3Count },
    { name: "بست بازویی بادبند ایکس", lenCm: xlRound((gutterRow[0] === "90×90×2" ? 0.9 : 0.8) * 100 + 2 * 4.5 + 2 * 2.5, 1), wCm: 2.5, count: isSpanish ? 0 : 4 * 2 * 2 * (bays - 1) },
    { name: "بست دیواره پایه اصلی", lenCm: xlRound((gutterRow[0] === "90×90×2" ? 0.9 : 0.8) * 100 + 5, 1), wCm: 5, count: Math.round(wallClampsMain) },
    { name: "بست دیواره پایه نما", lenCm: xlRound(parseFloat(mainColSpec) * 100 / 10 + 5, 1), wCm: 5, count: Math.round(wallClampsFacadeTotal) },
    { name: "بست رابط پروفیل", lenCm: 10, wCm: 3.3, count: Math.round(profileConnectors) },
    { name: "بست بازویی بادبند نما", lenCm: xlRound(parseFloat(mainColSpec) * 100 / 10 + 2 * 4.5 + 2 * 2.5, 1), wCm: 2.5, count: 4 * bays * corrFactor + (facadePosts === 3 ? 2 * bays * corrFactor : 0) },
    { name: "واشر اسکوار", lenCm: 3, wCm: 2.5, count: Math.round(sqWashers) },
  ];
  let sheetCutStripsTotal = 0;
  sheetCutPieces.forEach((pc) => {
    pc.perStrip = Math.max(1, Math.floor(100 / pc.wCm));
    pc.strips = pc.count > 0 ? xlRoundUp(pc.count / pc.perStrip) : 0;
    pc.usedCm = xlRound(pc.strips * pc.lenCm, 1);
    sheetCutStripsTotal += pc.usedCm;
  });
  const galvSheet2mmCount = xlRoundUp(sheetCutStripsTotal / 200);
  const galvSheet2mmKg = xlRound(galvSheet2mmCount * 2 * 2 * 7.85, 1);

  /* --- بادبند نما و V/K/X --- */
  const facadeBraceSideLen = xlRound(Math.sqrt(Math.pow(span / (facadePosts === 2 ? 3 : 4), 2) + Math.pow(isSpanish ? 2.5 : 3, 2)), 2);
  const facadeBraceSideCount = 4 * corrFactor * bays;
  const facadeBraceMidCount = facadePosts === 3 ? 2 * corrFactor * bays : 0;
  const facadeBraceClamps = facadeBraceSideCount + facadeBraceMidCount;
  const vProfileSpec = span < 9 ? "60×60×2" : "70×70×2";
  const vProfileKg = span < 9 ? 3.64 : 4.27;
  const kLongLen = xlRound((isSpanish ? 5 : 3) - parseFloat(gutterRow[0]) / 100, 2);
  const kLongCount = isSpanish ? 2 * (bays - 1) * corrFactor : 0;
  const kShortCount = isSpanish ? 2 * kLongCount : 0;
  const xCount = isSpanish ? 0 : 2 * 2 * (bays - 1) * corrFactor;
  const xLen = xlRound(Math.sqrt(Math.pow(3 - parseFloat(gutterRow[0]) / 100, 2) + gutter * gutter), 2);

  /* --- وزن‌ها (آمار وزن) --- */
  const wArchPipe = xlRound(archesTotal * archLen / 2 * 2 * 2.16 * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const wSupport = xlRound(mainArchesTotal * span * 1.97 * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const wBraceOuter = xlRound(archesTotal * 2 * geo.Rbrace * 1.13 * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const wBraceInner = xlRound(archesTotal * 2 * geo.Sinner * 1.13 * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const wBraceCrown = xlRound(archesTotal * 2 * geo.TtoCrown * 1.13 * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const wBraceSmall = span === 9.6 ? xlRound(archesTotal * 2 * geo.Usmall * 1.13 * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1) : 0;
  const wBracePurlin = xlRound(archesTotal * 2 * 3.3 * 1.13 * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const ridgeM = xlRound((Leff + 1) * bays * corrFactor, 2);
  const midPurlinM = xlRound(2 * (Leff + 1) * bays * corrFactor, 2);
  const wRidge = xlRound(ridgeM * 1.97 * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const wMidPurlin = xlRound(midPurlinM * 1.13 * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const wMainCols = xlRound((sideCount * sideCut + midCount * xlRound(gutter + geo.P + 0.5, 2)) * mainColKg * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const wFacadeCols = xlRound((facadeSideCount * facadeSideCut + facadeMidCount * facadeMidCut) * mainColKg * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const wHalfCols = xlRound(halfCols * 0.1 * mainColKg * (pipeType === "آبکاری" ? 1 + galvPct : 1), 1);
  const wCorrAll = corridorActive ? xlRound(
    corrArchPieces * 3 * 2.16 * (1 + galvPct) +
    corrFacadeCount * corrFacadeLen * mainColKg * (1 + galvPct) +
    corrArchCount * corridorWIn * 1.13 * (1 + galvPct) +
    corrArchCount * (corrVouter + corrVinner) * 1.13 * (1 + galvPct) +
    corrArchCount * (corrCentral1 + corrCentral2) * 1.13 * (1 + galvPct) +
    corrHalfCols * 0.1 * mainColKg * (1 + galvPct) +
    corrPurlinM * 1.55 * (1 + galvPct), 1) : 0;
  const skeletonKg = xlRound(wArchPipe + wSupport + wBraceOuter + wBraceInner + wBraceCrown + wBraceSmall + wBracePurlin + wRidge + wMidPurlin + wMainCols + wFacadeCols + wHalfCols + wCorrAll, 1);
  const fabAmount = Math.round(floorArea * (num(P.fabM2, 0) || 0));

  /* --- قیمت واحد هر گروه خرید (از قیمت‌های پایه) --- */
  let __lastPriceKey = "";
  const priceOf = (key: string, fb?: any) => {
    __lastPriceKey = key;
    const v = num(P[key], fb);
    if (key === "roofVentLine" && v === 0) return fb || 0; // صفر در این ورودی نشانه محاسبه خودکار است
    return v >= 0 ? v : (fb || 0);
  };
  const upPipe = priceOf("pipe60M", priceOf("skeletonKg", 165000) * 2.16);
  const upPipe42 = priceOf("pipe42M", priceOf("skeletonKg", 165000) * 1.97);
  const upPipe32 = priceOf("pipe32M", priceOf("skeletonKg", 165000) * 1.13);
  const upProfile = priceOf("profileM", 148000);
  const upSheetGalvKg = priceOf("sheetGalvKg", priceOf("skeletonKg", 165000) * 1.05);
  const upSheetBlackKg = priceOf("sheetBlackKg", priceOf("skeletonKg", 165000) * 0.92);
  const upBoltSet = priceOf("boltSet", 95000);
  const upPlasticM2 = priceOf("plasticM2", 28500);
  const upPolySheet = priceOf("polySheet", priceOf("polyM2", 94500) * 12.6);
  const upPadM2 = coolingKind === "cooler" ? priceOf("coolerM2", 1150000) : priceOf("padM2", 2380000);
  const upFan = String(p.fanSize) === "1.0" ? priceOf("fan10", 21500000) : priceOf("fan14", 38500000);
  const upConcreteM3 = priceOf("concreteM3", 2480000);
  const upCementBag = priceOf("cementBag", 185000);
  const upSandKg = priceOf("sandKg", 4200);
  const upGravelKg = priceOf("gravelKg", 3800);
  const upBlock = priceOf("block", priceOf("blockM2", 685000) * 0.08);
  const polyRoofSheetsEstimate = Math.max(1, bays * xlRoundUp(archLen / 2.1) * xlRoundUp(Leff / 6) * corrFactor);
  const polyRoofEstimateNote = "برآورد شبکه‌ای مقدماتی با شیت ۲٫۱×۶ و بدون بازیافت پرت؛ جهت نصب، هم‌پوشانی، اتصالات و نقشه برش پیش از سفارش باید بررسی شوند" + (corridorActive ? "؛ پوشش سقف کوریدور جداگانه نیازمند طراحی و بررسی است" : "") + ".";

  /* --- اقلام پیش‌فاکتور (بخش‌بندی اکسل) --- */
  const items = [];
  const itemKey = (section, title) => section === "اسکلت" ? "skeleton" : section === "پوشش" ? "cover" : section === "مصالح" ? "materials" : section === "سیستم گرمایشی" ? "heating" : section === "پنجره سقفی" ? (isFogger ? "fogger" : "cooling") : section === "سیستم سرمایشی" ? (isFogger ? "fogger" : "cooling") : section === "نصب سازه و تجهیزات" ? "install" : "cover";
  const addItem = (section: any, title: any, unit: any, qty: any, price: any, desc?: any, buy?: any) => {
    if (!(qty > 0)) return null;
    const it = { section, title, unit, qty: xlRound(qty, 2), price: Math.round(price || 0), amount: Math.round(xlRound(qty, 2) * (price || 0)), desc: desc || "", sec: itemKey(section, title) };
    (it as any).key = __lastPriceKey || undefined;
    if (buy) (it as any).buy = buy;
    items.push(it);
    return it;
  };
  const archKindName = p.archPipe === "oval" ? "اوال" : "گرد (ساده)";
  addItem("اسکلت", "اسکلت گالوانیزه " + modelName + " (لوله و پروفیل، " + pipeType + ")", "کیلوگرم", xlRound(skeletonKg - wCorrAll, 1), priceOf("skeletonKg", 165000),
    "کمان " + archKindName + " ۶۰×۱٫۵، کمان اصلی با ساپورت ۴۲×۲، پایه اصلی " + mainColSpec + "، سرانداز رأس و میانی، ناودان ورق ۲ میل، بادبندها و تمام بست‌ها و اتصالات" + (corridorActive ? " + کوریدور معکوس عرض " + fa(corridorWIn) + " متر" : ""),
    { group: "لوله و پروفیل گالوانیزه", supplierCat: "لوله/ورق/پروفیل", note: "وزن برآوردی سازه اصلی؛ کوریدور در ردیف جداگانه" });
  if (!plasticListUsed) addItem("پوشش", "هشدار: پلاستیک نیازمند تعیین عرض یا طول رول و نقشه برش", "بررسی", 1, 0,
    "هیچ‌کدام از دو فهرست برای قطعات موردنیاز معتبر نیست؛ برآورد پلاستیک در مبلغ لحاظ نشده است. عرض و طول قطعات و امکان تهیه رول یا اتصال باید بررسی شود.",
    { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
  if (isPlasticBody) {
    addItem("پوشش", "پلاستیک گلخانه‌ای ۲۲۰ میکرون UV " + uv + " (سقف، نما و دیواره‌های طولی) با مواد ضدچکه و آنتی‌فوگ", "مترمربع", plasticBuyArea, upPlasticM2,
      "فیلم ۲۲۰ میکرون با UV " + uv + "، مواد ضدچکه (آنتی‌دراپ) و آنتی‌فوگ" + (plasticCustom ? "؛ برش سفارشی (بیش از ۱۰۰۰ مترمربع)" : "؛ رول‌های استاندارد ۵۰ متری") + "؛ خرید بهینه " + (plasticListUsed === 2 ? "فهرست ۲" : "فهرست ۱"),
      { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H", note: "فهرست " + plasticListUsed + " پوشش" });
  } else {
    addItem("پوشش", "شیت پلی‌کربنات دوجداره شفاف ۶ میل بدنه (۲٫۱×۶ متر)", "شیت", polySheets, upPolySheet,
      "شیت ۲٫۱×۶ متر، مدل خرید " + polyModel + (roofIsPoly ? "؛ سقف پلی‌کربنات در ردیف جداگانه" : ""),
      { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H", note: "مدل " + polyModel });
    if (!roofIsPoly && plasticRoofBuyArea > 0) addItem("پوشش", "پلاستیک گلخانه‌ای ۲۲۰ میکرون UV " + uv + " سقف (بدنه پلی‌کربنات) با مواد ضدچکه و آنتی‌فوگ", "مترمربع", plasticRoofBuyArea, upPlasticM2,
      "فیلم ۲۲۰ میکرون با UV " + uv + "، آنتی‌دراپ/آنتی‌فوگ" + (plasticCustom ? "؛ برش سفارشی" : "؛ رول استاندارد ۵۰ متری") + "؛ خرید " + (plasticListUsed === 2 ? "فهرست ۲" : "فهرست ۱"),
      { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H", note: "فهرست " + plasticListUsed + " پوشش — سقف" });
    if (roofIsPoly) addItem("پوشش", "شیت پلی‌کربنات دوجداره شفاف ۶ میل سقف (۲٫۱×۶ متر) — برآورد مقدماتی", "شیت", polyRoofSheetsEstimate, upPolySheet, polyRoofEstimateNote, { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
    addItem("پوشش", "پروفیل آلومینیوم H بدنه پلی‌کربنات", "متر", polyHTotalM, priceOf("aluProfileM", 320000), "پروفیل آلومینیوم H اتصال شیت‌ها به اسکلت بدنه", { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
    addItem("پوشش", "پاسار آلومینیوم روی دیوار بلوکی + پیچ و رول‌پلاک", "متر", polyPassM, priceOf("aluProfileM", 320000), "پاسار روی دیوار بلوکی با پیچ و رول‌پلاک", { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
    addItem("پوشش", "پروفیل F آلومینیوم زیر ناودانی + میخ‌پرچ", "متر", polyFM, priceOf("aluProfileM", 320000), "پروفیل F زیر ناودانی با میخ‌پرچ", { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
    addItem("پوشش", "نبشی آلومینیوم ۴ کنج‌ها و کمان نما + پیچ ۶×۳", "متر", polyAngleM, priceOf("aluProfileM", 320000), "نبشی کنج‌ها و کمان نماها با پیچ ۶×۳", { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
    addItem("پوشش", "تسمه آلومینیوم تخت ۲ میل + پیچ ۶×۳", "متر", polyStripM, priceOf("aluProfileM", 320000), "تسمه آلومینیوم تخت ۲ میل با پیچ ۶×۳", { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
    addItem("پوشش", "چسب آلومینیوم نواری سر و ته قطعات", "رول", polyTapeRolls, priceOf("tapeRoll", 1450000), "چسب آلومینیوم نواری رول ۵۰ متری سر و ته قطعات", { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
  }
  if (roofIsPoly && isPlasticBody) {
    addItem("پوشش", "شیت پلی‌کربنات دوجداره شفاف ۶ میل سقف (۲٫۱×۶ متر) — برآورد مقدماتی", "شیت", polyRoofSheetsEstimate, upPolySheet, polyRoofEstimateNote, { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
  }
  addItem("پوشش", isPlasticBody ? "پروفیل H گالوانیزه دیواره‌ها و نماها + قفل فنر" : "پروفیل U گالوانیزه دیواره‌ها و نماها", "متر", profileHUM, upProfile,
    "شاخه‌های " + fa(profileBranch) + " متری برای دیواره‌ها، نماها و روی کمان‌ها",
    { group: "لوله و پروفیل گالوانیزه", supplierCat: "لوله/ورق/پروفیل" });
  addItem("پوشش", "لاکینک پوشش + قفل فنر + پیچ خودکار", "متر", lockinkM, priceOf("lockinkM", 38500), "لاکینک ورق ۱ میل با قفل فنر و پیچ خودکار", { group: "لاکینک و قفل فنر", supplierCat: "لوله/ورق/پروفیل" });
  if (isPad) {
    addItem("سیستم سرمایشی", (coolingKind === "cooler" ? "پوشال کولری استاندارد" : "پد سلولزی ۱۰ سانت") + " تمام‌عرض", "مترمربع", padRealArea, upPadM2,
      "پد تمام‌عرض سرتاسری سازه" + (padWarn ? "؛ انحراف " + fa(padDevPct, 1) + "٪ از مساحت استاندارد (تمام‌عرض)" : ""),
      { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "فن اگزاست " + fanSizeName + " دمپر اتومات پره استیل", "دستگاه", fans, upFan,
      "ظرفیت هر فن " + fa(fanCap) + " مترمکعب‌برساعت؛ مبنای ۸ CFM/ft²",
      { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "قاب بالای پد + قاب پایین پد (ورق گالوانیزه ۱ میل، متر طول سفارشی)", "متر", padFrameLowerM + padFrameUpperM, priceOf("padFrameM", 285000), "قاب پایین و بالا ورق گالوانیزه ۱ میل با پیچ نوک‌مته‌ای", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "پمپ پد " + fa(padPumpMotorW) + " وات (" + fa(padPumpHP, 1) + " اسب) خروجی " + fa(padOutletInch) + " اینچ — پیشنهاد بازار", "دستگاه", 1, priceOf("padPump", 68500000), "پیشنهاد بازار بر مبنای هد و دبی شبکه پد؛ خروجی " + fa(padOutletInch) + " اینچ (گردشده رو به پایین).", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "منبع پلی‌اتیلن پد کاملاً دفن‌شده " + fa(padTankSize) + " لیتر + " + padFloat, "دستگاه", 1, priceOf("padTank", 68500000), "منبع دفن‌شده با " + padFloat + "؛ حجم کاری بر مبنای ۱۸ لیتر/مترمربع پد", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "لوله‌کشی و اتصالات آب پد (PE، پلیکا ۱۱۰ و شیرآلات)", "ست", 1, priceOf("padPlumbingSet", 48500000),
      (padReinforced ? "تغذیه تقویت‌شده از " + padFeedMode + "؛ هدر بیرون قاب + رایزرهای ۳۲ داخل قاب" : "توزیع PE حداکثر ۴۲ میلی‌متر داخل قاب") + "؛ جمع‌آوری پلیکا ۱۱۰ زیر پد با خروجی‌های خرطومی",
      { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    if (roofExhaustCount > 0) addItem("سیستم سرمایشی", "فن تخلیه سقفی ۱×۱ زیر کمان اول", "دستگاه", roofExhaustCount, priceOf("fan10", 21500000), "به‌ازای هر دو دهانه یک فن", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    if (p.skylight && coolingKind !== "fogger") {
      const spans = p.skylightPattern === "alternate" ? Math.ceil(bays / 2) : p.skylightPattern === "custom" ? Math.max(1, Math.min(bays, Math.round(num(p.skylightSpans, bays)))) : bays;
      addItem("پنجره سقفی", "پنجره سقفی " + (p.skylightButterfly === false ? "یک‌طرفه" : "پروانه‌ای (دوطرفه)") + " با موتور گیربکسی", "متر", spans * Leff, priceOf("skylightM", 425000), "الگوی " + (p.skylightPattern === "alternate" ? "یکی‌درمیان" : p.skylightPattern === "custom" ? "دلخواه" : "همهٔ دهانه‌ها") + " با موتور گیربکسی", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    }
  } else if (isFogger) {
    addItem("سیستم سرمایشی", "پمپ فشارقوی فوگر سه‌فاز " + fa(fogPumpHP, 1) + " اسب (فشار نامی " + fa(fogRatedP) + " بار)", "دستگاه", 1, fogPumpChoice === "13.5" ? priceOf("fogPump135", 142000000) : priceOf("fogPump20", 198000000),
      "فشار نامی " + fa(fogRatedP) + " بار؛ دبی نامی " + fa(fogRatedFlow, 1) + " لیتر‌بر‌دقیقه؛ فشار کاری " + fa(fogWorkP, 1) + " بار",
      { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "نازل فوگر سرامیکی " + fa(fogNozzleMicron) + " میکرون (" + (fogDouble ? "دوطرفه" : "تک‌طرفه") + ")", "عدد", fogNozzles, priceOf("fogNozzle", 430000),
      "نازل سرامیکی " + fa(fogNozzleMicron) + " میکرون (" + (fogDouble ? "دوطرفه" : "تک‌طرفه") + ")؛ دبی هر نازل " + fa(fogNozzleFlow, 3) + " لیتر‌بر‌دقیقه در " + fa(fogPressure) + " بار",
      { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "ایستگاه فیلتراسیون و اتاقک مه‌پاش فوگر", "ست", 1, priceOf("fogFilterSet", 68500000),
      "فیلتر دو مرحله‌ای ۵ و ۱ میکرون با هوزینگ و المنت، شیرهای مکش و درین و گیج‌ها؛ اتاقک " + (fogChamberAttached ? "چسبیده به سازه" : "جدا از سازه با لوله رابط"),
      { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "لوله پلی‌آمید فوگر (شاخه سایز " + fa(fogBranchSize) + "، اصلی سایز " + fa(fogMainSize) + ") + اتصالات و آویزها", "رول", fogBranchRolls + fogMainRolls + fogLinkRolls, priceOf("paRoll50", 6850000),
      "لوله پلی‌آمید شاخه و اصلی با سه‌راهی، ته‌خط و شیر تخلیه انتهای هر خط و آویزها",
      { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "فن سیرکوله " + circDia, "دستگاه", circFans, priceOf("circFan", 18500000), "گردش حداقل ۲۰ بار حجم در ساعت؛ ظرفیت هر فن " + fa(circFlow) + " مترمکعب‌برساعت", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "دریچه سقفی دوطرفه با موتورگیربکس اتومات برقی", "متر", Leff * roofVentLines, priceOf("skylightM", 425000), "بازشو هر طرف ۱٫۵ متر با موتورگیربکس اتومات برقی", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "رول‌آپ کناری با موتور برقی (هر دو طرف دیواره طولی)", "متر", rollupM, priceOf("rollupM", 310000), "رول‌آپ هر دو طرف با موتور برقی" + (insectOn ? " + توری ضدحشره مش‌ریز" : ""), { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم سرمایشی", "شیر برقی زون فوگر", "عدد", fogZones, priceOf("fogSolenoid", 6850000), "کنترل زون‌بندی فوگر؛ زون‌ها پشت سر هم روشن می‌شوند", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    if (fogTankOn) addItem("سیستم سرمایشی", "منبع ذخیره پلی‌اتیلن فوگر روکار کنار اتاقک " + fa(fogTankSize) + " لیتر با درپوش، شیر توپی و فلوتر", "دستگاه", 1, priceOf("fogTank", 38500000), "ذخیره چند روز اوج مصرف با ضریب اطمینان", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
  }
  if (heatIsFurnace) {
    addItem("سیستم گرمایشی", "کوره هوای گرم " + fa(furnaceCapSel) + " کیلوکالری‌برساعت — " + fuelName, "دستگاه", heatCount, furnaceCapSel >= 300000 ? priceOf("furnace300", 215000000) : priceOf("furnace250", 168000000),
      "بازده " + fa(Math.round(heatEff * 100)) + "٪؛ بار طرح با ضریب اطمینان ۱۰٪؛ حداقل دمای محاسبه " + fa(heatDesignT) + "°C",
      { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم گرمایشی", "مشعل " + burnerName + " متناسب با ظرفیت کوره و سوخت " + fuelName, "دستگاه", heatCount, priceOf("burner", 38500000), "مشعل گازی گرم‌ایران؛ متناسب با ظرفیت و نوع سوخت", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم گرمایشی", "فن سانتریفیوژ/حلزونی کوره " + fa(heatFanMotor, 1) + " کیلووات", "دستگاه", heatCount, priceOf("furnaceFan", 28500000), "فن حلزونی متناسب با کوره؛ کنترل هوادهی کارخانه‌ای", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم گرمایشی", "دودکش کوره قطر " + fa(chimneyDia) + " سانت + زانو، کلاهک و سکوی عبور از پوشش", "متر", chimneyM, priceOf("chimneyM", 685000), "دودکش با زانو، کلاهک و سکوی آب‌بندی روی پوشش", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    addItem("سیستم گرمایشی", "ترموستات محیطی و سنسور دمای کوره + شیر گاز/سوخت و صافی + پایه کارخانه‌ای", "ست", heatCount, priceOf("thermostatSet", 9850000), "ترموستات و سنسور هر کوره با خط سوخت و شیر گاز/سوخت", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
    if (ductOn) addItem("سیستم گرمایشی", "کانال پلاستیکی استوانه‌ای سوراخ‌دار قطر " + fa(ductDia) + " میلی‌متر + بست آویز و ته‌خط", "متر", ductM, priceOf("ductM", 165000), "کانال استوانه‌ای سوراخ‌دار با بست آویز و ته‌خط؛ سرعت هوا حداکثر ۶ متر‌بر‌ثانیه", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
  } else if (heatingKind !== "none") {
    addItem("سیستم گرمایشی", "سیستم گرمایش " + ({ unit: "یونیت هیتر", radiant: "گرما تاب (تابشی)", jet: "جت هیتر" }[heatingKind] || heatingKind) + " — به‌زودی", "دستگاه", 1, 0, "این سیستم در نسخه فعلی متره ندارد و به‌صورت «به‌زودی» ثبت شده است.", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
  }
  if (concreteMode === "ready") {
    addItem("مصالح", "بتن آماده عیار ۳۵۰ فونداسیون پایه‌های اصلی", "مترمکعب", readyM3, upConcreteM3, "بتن آماده عیار ۳۵۰ برای پایه‌های اصلی؛ پایه‌های نما بتن در محل", { group: "مصالح ساختمانی", supplierCat: "بتن/بلوک/سیمان" });
  } else {
    addItem("مصالح", "سیمان بتن در محل عیار ۳۵۰ (فونداسیون اصلی و نما)", "کیلوگرم", siteCementKg, upCementBag / 50, "بتن در محل عیار ۳۵۰ برای فونداسیون اصلی و نما", { group: "مصالح ساختمانی", supplierCat: "بتن/بلوک/سیمان" });
    addItem("مصالح", "ماسه شسته بتن", "کیلوگرم", siteSandKg, upSandKg, "ماسه شسته بتن در محل", { group: "مصالح ساختمانی", supplierCat: "بتن/بلوک/سیمان" });
    addItem("مصالح", "شن بتن", "کیلوگرم", siteGravelKg, upGravelKg, "شن بتن در محل", { group: "مصالح ساختمانی", supplierCat: "بتن/بلوک/سیمان" });
  }
  addItem("مصالح", "سیمان ملات بلوک‌چینی و اندود دیوار", "کیلوگرم", mortarCementKg + plasterCementKg, upCementBag / 50, "ملات و اندود دوطرفه دیوار", { group: "مصالح ساختمانی", supplierCat: "بتن/بلوک/سیمان" });
  addItem("مصالح", "ماسه دوبارشور ملات و اندود", "کیلوگرم", mortarSandKg + plasterSandKg, upSandKg, "ماسه دوبارشور ملات و اندود", { group: "مصالح ساختمانی", supplierCat: "بتن/بلوک/سیمان" });
  addItem("مصالح", "بلوک سیمانی دیوار پیرامونی یک متری", "عدد", blocksTotal, upBlock, "بلوک ۳۸×۱۹×۱۹ سانت، دیوار پیرامونی یک متری" + (corridorActive ? " شامل دیوارهای کوریدور" : ""), { group: "مصالح ساختمانی", supplierCat: "بتن/بلوک/سیمان" });
  if (corridorActive) {
    addItem("اسکلت", "کوریدور معکوس (کمان، پایه نما، ساپورت، دستک V و مرکزی، سرانداز و اتصالات)", "کیلوگرم", wCorrAll, priceOf("skeletonKg", 165000), "عرض " + fa(corridorWIn) + " متر؛ کمان و ساپورت با دستک V و مرکزی، سرانداز، نیم‌طول‌های رو به پایین و ناودان عرضی تمام‌عرض با خروجی به ناودان کوریدور", { group: "لوله و پروفیل گالوانیزه", supplierCat: "لوله/ورق/پروفیل" });
    if (isPlasticBody && corrPlasticArea > 0) addItem("پوشش", "پلاستیک پوشش کوریدور ۲۲۰ میکرون UV " + uv, "مترمربع", corrPlasticArea, upPlasticM2, "سقف و دیواره‌های کوریدور", { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
    if (!isPlasticBody && corrPolySheets > 0) addItem("پوشش", "شیت پلی‌کربنات پوشش کوریدور", "شیت", corrPolySheets, upPolySheet, "سقف و دیواره‌های کوریدور", { group: "پلاستیک و پوشش", supplierCat: "پلاستیک/پلی‌کربنات/H" });
    addItem("پوشش", "پنجره سقفی کوریدور با موتورگیربکس", "متر", corrWinLines * width, priceOf("skylightM", 425000), "خط " + (corrWinLines === 2 ? "دوطرفه" : "یک‌طرفه") + " با موتورگیربکس", { group: "تجهیزات سرمایش و گرمایش", supplierCat: "فن/پد/پمپ/کوره" });
  }
  // ساخت داخلی فقط داخل مبلغ اسکلت (بدون ردیف/شرح جدا)
  const skel = items.find((i) => i.section === "اسکلت");
  if (skel && fabAmount > 0) {
    skel.amount += fabAmount;
    skel.price = skel.amount / skel.qty;
  }
  // مبلغ ساختِ واقعاً موجود در اقلام انتخابی: فقط اگر بخش اسکلت فعال است ساخت داخل مبلغ اسکلت می‌نشیند؛
  // اگر اسکلت خاموش باشد هیچ ساخت‌ی در اقلام نیست و نباید چیزی از مبنای نصب اقلام دیگر کسر شود.
  const fabInItems = inc("skeleton") && skel ? fabAmount : 0;
  for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (!inc(it.sec)) items.splice(i, 1); }
  const subtotal = items.reduce((s, i) => s + i.amount, 0);
  const installPct = num(p.installPct, P.installPct ?? 18);
  // مبنای نصب اکسل (B5): جمع مبلغ اقلام خریدِ انتخاب‌شده — ساخت (B17) صراحتاً در مبنا نیست؛
  // حمل داخل مبلغ همان قلم است و ردیف جدا ندارد. پس مبنا = subtotal − fabInItems (ساختِ داخل اسکلتِ انتخاب‌شده).
  const installBase = Math.max(0, subtotal - fabInItems);
  const installAmount = inc("install") ? Math.round(installBase * installPct / 100) : 0;
  const installPerM2 = Math.round(installAmount / Math.max(1, floorArea));
  if (inc("install")) items.push({ section: "نصب سازه و تجهیزات", title: "نصب سازه و تجهیزات اجرایی", unit: "٪ از اقلام انتخابی", qty: installPct, price: installBase / 100, amount: installAmount, desc: "نصب اسکلت، پوشش و تجهیزات؛ " + fa(installPct) + "٪ از مبنای برآوردی، معادل " + money(installPerM2) + " به ازای هر مترمربع زیربنا", sec: "install" });

  /* --- فهرست خرید آزمایشی و بخش‌بندی‌شده، در حال تطبیق با v38 --- */
  const buy = [];
  const BUY_SEC_MAP = { "لوله و پروفیل گالوانیزه": "skeleton", "ورق و ناودان": "skeleton", "پیچ، مهره و واشر": "skeleton", "پلاستیک و پوشش": "cover", "پروفیل پوشش": "cover", "مصالح ساختمانی": "materials" };
  const addBuy = (group: any, title: any, spec: any, unit: any, qty: any, price: any, note?: any, cat?: any, secOverride?: any) => {
    if (!(qty > 0)) return;
    const sec = secOverride || (group === "تجهیزات سرمایش و گرمایش" ? (heatIsFurnace && /کوره|مشعل|دودکش|ترموستات|کانال پلاستیکی|فن حلزونی/.test(title) ? "heating" : (isFogger ? "fogger" : "cooling")) : group === "لاکینک و قفل فنر" ? "cover" : group === "نصب سازه و تجهیزات" ? "install" : (BUY_SEC_MAP[group] || "skeleton"));
    const q = xlRound(qty, 2), unitPrice = Math.round(price || 0);
    const inquirySpec = [spec, note].filter(Boolean).join("؛ ");
    buy.push({ group, title, spec: inquirySpec, unit, qty: q, price: unitPrice, amount: Math.round(q * unitPrice), note: note || "", supplierCat: cat || "", sec, key: __lastPriceKey || undefined });
  };
  const pipeBuyUnit = pipeType === "آبکاری" ? upPipe : upPipe;
  if (pipeType === "آبکاری") {
    addBuy("لوله و پروفیل گالوانیزه", "لوله کمان " + archKindName + " ۶۰×۱٫۵ (آبکاری کیلویی)", "کیلوگرم", "کیلوگرم", wArchPipe, upPipe / (2.16 * (1 + galvPct)), "قیمت کیلویی بر مبنای قیمت متری و وزن محاسباتی آبکاری تبدیل شده است؛ قیمت واقعی را استعلام کنید.", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "لوله ساپورت ۴۲×۲ (آبکاری کیلویی)", "کیلوگرم", "کیلوگرم", wSupport, upPipe42 / (1.97 * (1 + galvPct)), fa(Math.round(mainArchesTotal)) + " ساپورت به طول دهانه؛ قیمت کیلویی تبدیل‌شده از متری", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "لوله دستک کمان ۳۲×۱٫۵ (آبکاری کیلویی)", "کیلوگرم", "کیلوگرم", wBraceOuter + wBraceInner + wBraceCrown + wBraceSmall + wBracePurlin, upPipe32 / (1.13 * (1 + galvPct)), "دستک بیرونی/درونی/به تاج/کوچک/به سرانداز؛ قیمت کیلویی تبدیل‌شده از متری", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "سرانداز رأس ۴۲×۲ (آبکاری کیلویی)", "کیلوگرم", "کیلوگرم", wRidge, upPipe42 / (1.97 * (1 + galvPct)), "طول برآوردی " + fa(ridgeM, 1) + " متر؛ قیمت کیلویی تبدیل‌شده از متری", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "سرانداز میانی ۳۲×۱٫۵ (آبکاری کیلویی)", "کیلوگرم", "کیلوگرم", wMidPurlin, upPipe32 / (1.13 * (1 + galvPct)), "طول برآوردی " + fa(midPurlinM, 1) + " متر؛ قیمت کیلویی تبدیل‌شده از متری", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "پروفیل پایه اصلی و نما " + mainColSpec + " (آبکاری کیلویی)", "کیلوگرم", "کیلوگرم", wMainCols + wFacadeCols + wHalfCols, upProfile / (mainColKg * (1 + galvPct)), fa(Math.round(mainPosts + facadePostsTotal)) + " پایه اصلی و نما؛ قیمت کیلویی تبدیل‌شده از متری" + (halfCols ? " + " + fa(Math.round(halfCols)) + " نیم‌پایه" : ""), "لوله/ورق/پروفیل");
  } else {
    addBuy("لوله و پروفیل گالوانیزه", "لوله کمان " + archKindName + " ۶۰×۱٫۵ (ورق فابریک، متری)", "متر", "متر", archesTotal * archLen, upPipe, fa(Math.round(archesTotal)) + " کمان × " + fa(archLen, 1) + " متر (دو نیم‌کمان " + fa(archLen / 2, 1) + " متری)", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "لوله ساپورت ۴۲×۲ (ورق فابریک، متری)", "متر", "متر", mainArchesTotal * span, upPipe42, fa(Math.round(mainArchesTotal)) + " ساپورت به طول دهانه " + fa(span, 1) + " متر", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "لوله دستک کمان ۳۲×۱٫۵ (ورق فابریک، متری)", "متر", "متر", archesTotal * 2 * (geo.Rbrace + geo.Sinner + geo.TtoCrown + geo.Usmall + 3.3), upPipe32, "دستک بیرونی " + fa(geo.Rbrace, 2) + "م، درونی " + fa(geo.Sinner, 2) + "م، به تاج " + fa(geo.TtoCrown, 2) + "م" + (geo.Usmall ? "، کوچک " + fa(geo.Usmall, 2) + "م" : "") + "، به سرانداز ۳٫۳م — دو عدد در هر کمان", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "سرانداز رأس ۴۲×۲ (ورق فابریک، متری)", "متر", "متر", ridgeM, upPipe42, "شاخه‌های " + fa(branchLen, 1) + " متری؛ نیازمند بررسی پرت برش", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "سرانداز میانی ۳۲×۱٫۵ (ورق فابریک، متری)", "متر", "متر", midPurlinM, upPipe32, "شاخه‌های " + fa(branchLen, 1) + " متری؛ نیازمند بررسی پرت برش", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "پروفیل پایه اصلی و نما " + mainColSpec + " (ورق فابریک، متری)", "متر", "متر", sideCount * sideCut + midCount * xlRound(gutter + geo.P + 0.5, 2) + facadeSideCount * facadeSideCut + facadeMidCount * facadeMidCut + halfCols * 0.1, upProfile, fa(Math.round(mainPosts)) + " پایه اصلی + " + fa(Math.round(facadePostsTotal)) + " پایه نما" + (halfCols ? " + " + fa(Math.round(halfCols)) + " نیم‌پایه" : ""), "لوله/ورق/پروفیل");
  }
  addBuy("ورق و ناودان", "ورق گالوانیزه ۲ میل رول ناودان (عرض گسترده ۵۰ سانت)", "کیلوگرم", "کیلوگرم", gutterKg, upSheetGalvKg, fa(gutterPieces) + " قطعه ۵٫۱ متری (" + fa(gutterRollM, 1) + " متر رول) برای " + fa(bays + 1) + " ناودان طولی" + (corridorActive ? " + ناودان عرضی کوریدور" : "") + "؛ چسب آکواریوم آب‌بندی: " + fa(xlRoundUp(gutterPieces / 5)) + " بسته ۲۵۰ گرمی", "لوله/ورق/پروفیل");
  addBuy("ورق و ناودان", "ورق سیاه ۲ میل سرخط و ته‌خط ناودان + درپوش ۶ میل و خروجی ۹۰×۱٫۵", "کیلوگرم", "کیلوگرم", xlRound(2 * (bays + 1) * 0.3 * 0.25 * 6 * 7.85 + 2 * (bays + 1) * 0.15 * 3.27, 1), upSheetBlackKg, fa(2 * (bays + 1)) + " درپوش و " + fa(2 * (bays + 1)) + " خروجی آب ۹۰ (آبکاری گرم)", "لوله/ورق/پروفیل");
  addBuy("ورق و ناودان", "ورق گالوانیزه ۲ میل بست‌ها و واشر اسکوار (شیت ۱×۲)", "شیت", "شیت", galvSheet2mmCount, priceOf("sheetGalv2mm", upSheetGalvKg * 2 * 2 * 7.85), "طبق نقشه برش ورق: " + fa(sheetCutPieces.reduce((s, x) => s + x.count, 0)) + " قطعه بست و واشر در " + fa(sheetCutStripsTotal, 0) + " سانت نوار مصرفی", "لوله/ورق/پروفیل");
  addBuy("ورق و ناودان", "ورق سیاه ۳ میل بست سرستون و سرتاج (شیت ۱×۲)", "شیت", "شیت", headPlateSheets, priceOf("sheetBlack3mm", upSheetBlackKg * 2 * 2 * 7.85), "کفی و لوله‌گیر سرستون‌ها و بست سرتاج " + fa(Math.round(crownClamps)) + " کمان (آبکاری گرم)", "لوله/ورق/پروفیل");
  addBuy("ورق و ناودان", "ورق سیاه ۶ میل درپوش ناودان و فلنچ لوله پلاستیک‌کش", "شیت", "شیت", endcapSheets, priceOf("sheetBlack6mm", upSheetBlackKg * 2 * 2 * 6 * 7.85), fa(2 * (bays + 1)) + " درپوش ناودان" + (isPlasticBody ? " + فلنچ‌های بست پلاستیک‌کش" : "") + " (آبکاری گرم)", "لوله/ورق/پروفیل");
  const boltTotal = Math.round(
    (archesTotal * 2 + lamp6Count + lamp4Count + crimpBolts + wallClampsMain + wallClampsFacadeTotal + profileConnectors + facadeBraceClamps * 2 + (isSpanish ? kLongCount + kShortCount : xCount * 2) + mainPosts * 2 + (corridorActive ? corrHolderPairs * 2 + corrHeadPlates : 0)) * 1);
  addBuy("پیچ، مهره و واشر", "پیچ و مهره و واشر گالوانیزه اتصالات اسکلت (ست کامل)", "ست", "ست", Math.max(1, boltTotal), upBoltSet, "پیچ‌های ۸×۳، ۸×۲، ۱۰×۸ و ۱۰×۵ با مهره و واشر متناظر برای بست‌های سرتاج، دستک، کرپی، دیواره، رابط پروفیل و بادبندها (جمع تفکیکی در لیست خرید اکسل)", "پیچ و اتصالات");
  addBuy("لاکینک و قفل فنر", "لاکینک ورق گالوانیزه ۱ میل گسترده ۵٫۵ سانت", "شاخه ۵ متری", "شاخه", lockinkBranches, priceOf("lockinkBranch", priceOf("lockinkM", 38500) * 5), "جمع " + fa(lockinkM, 1) + " متر (کمان " + fa(lockinkArchM, 1) + "م" + (lockinkWallM ? " + زیر ناودانی‌های کناری " + fa(lockinkWallM, 1) + "م" : "") + ")، وزن " + fa(lockinkKg, 1) + " کیلوگرم", "لوله/ورق/پروفیل");
  addBuy("لاکینک و قفل فنر", "قفل فنر ۲ متری + پیچ خودکار چهارسو", "شاخه", "شاخه", springBranches, priceOf("springBranch", 185000), "قفل فنر " + fa(springLockM, 1) + " متر؛ پیچ خودکار هر ۰٫۲ متر لاکینک: " + fa(selfDrillScrews) + " عدد", "پیچ و اتصالات");
  if (isPlasticBody) {
    addBuy("لوله و پروفیل گالوانیزه", "لوله سیاه ۴۲×۲ بست پلاستیک‌کش + لوله پلاستیک‌کش ۳۲×۲", "متر", "متر", tiePipeM, upPipe32, "بست پلاستیک‌کش با پیچ جوشی و فلنچ ورق ۶ میل (آبکاری گرم)؛ لوله پلاستیک‌کش " + fa(tiePipeBranches) + " شاخه ۶ متری", "لوله/ورق/پروفیل");
  }
  addBuy("لوله و پروفیل گالوانیزه", "بادبند نما لوله ۶۰×۱٫۵ (پایه کناری و وسط)", "متر", "متر", (facadeBraceSideCount + facadeBraceMidCount) * facadeBraceSideLen, upPipe, "قطعه " + fa(facadeBraceSideLen, 2) + " متری؛ کناری " + fa(facadeBraceSideCount) + " + وسط " + fa(facadeBraceMidCount) + " عدد", "لوله/ورق/پروفیل");
  if (isSpanish) {
    addBuy("لوله و پروفیل گالوانیزه", "بادبند K ابتدا و انتها (پروفیل " + vProfileSpec + ")", "متر", "متر", kLongCount * kLongLen + kShortCount * 1.5, upProfile, "بلند " + fa(kLongCount) + " × " + fa(kLongLen, 2) + "م + کوتاه " + fa(kShortCount) + " × ۱٫۵م", "لوله/ورق/پروفیل");
  } else {
    addBuy("لوله و پروفیل گالوانیزه", "بادبند ضربدری X ابتدا و انتها لوله ۳۲×۱٫۵", "متر", "متر", xCount * xLen, upPipe32, fa(xCount) + " قطعه × " + fa(xLen, 2) + " متر", "لوله/ورق/پروفیل");
  }
  addBuy("لوله و پروفیل گالوانیزه", "بادبند V گوشه‌ها (پروفیل " + vProfileSpec + ")", "متر", "متر", 4 * (gutter * 0 + 2.5) + 4 * 1.5, upProfile, "چهار گوشه سازه مطابق قواعد ثابت", "لوله/ورق/پروفیل");
  if (!plasticListUsed) addBuy("پلاستیک و پوشش", "هشدار: مقدار خرید پلاستیک تعیین نشده — بررسی عرض و طول رول و نقشه برش", "نیازمند بررسی، مقدار خرید نامشخص", "بررسی", 1, 0, "هیچ‌یک از دو فهرست برای تمام قطعات معتبر نیست؛ قیمت پلاستیک در جمع درج نشده است. برای سفارش واقعی باید نقشه برش و امکان تأمین مشخص شود.", "پلاستیک/پلی‌کربنات/H");
  if (isPlasticBody) {
    const plasticSecDesc = (sec: any, label?: any) => "عرض قطعه " + fa(sec.pieceW, 2) + "م، طول قطعه " + fa(sec.pieceL, 1) + "م، خرید " + fa(sec.width, 1) + "×" + fa(sec.len, 0) + "م در " + fa(sec.rolls) + " رول؛ مواد ضدچکه و آنتی‌فوگ";
    addBuy("پلاستیک و پوشش", "پلاستیک ۲۲۰ میکرون UV " + uv + " سقف — فهرست خرید " + plasticListUsed, "مترمربع", "مترمربع", plasticSections.roof.area, upPlasticM2, plasticSecDesc({ ...plasticSections.roof, pieceW: plasticRoofW, pieceL: plasticRoofL }) + "؛ " + fa(plasticSections.roof.rolls) + " رول", "پلاستیک/پلی‌کربنات/H");
    addBuy("پلاستیک و پوشش", "پلاستیک ۲۲۰ میکرون UV " + uv + " نماها — فهرست خرید " + plasticListUsed, "مترمربع", "مترمربع", plasticSections.facade.area, upPlasticM2, plasticSecDesc({ ...plasticSections.facade, pieceW: plasticFacadeW, pieceL: plasticFacadeL }) + "؛ " + fa(plasticSections.facade.rolls) + " رول", "پلاستیک/پلی‌کربنات/H");
    addBuy("پلاستیک و پوشش", "پلاستیک ۲۲۰ میکرون UV " + uv + " دیواره‌های طولی — فهرست خرید " + plasticListUsed, "مترمربع", "مترمربع", plasticSections.wall.area, upPlasticM2, plasticSecDesc({ ...plasticSections.wall, pieceW: plasticWallW, pieceL: plasticWallL }) + "؛ " + fa(plasticSections.wall.rolls) + " رول؛ وزن کل پلاستیک " + fa(plasticKg, 1) + " کیلوگرم", "پلاستیک/پلی‌کربنات/H");
  } else {
    addBuy("پلاستیک و پوشش", "شیت پلی‌کربنات ۶ میل بدنه — مدل " + polyModel, "شیت ۲٫۱×۶", "شیت", polySheets, upPolySheet, "مساحت خرید " + fa(polyBuyArea, 1) + " مترمربع؛ سطح نصب خالص " + fa(polyNetArea, 1) + " مترمربع", "پلاستیک/پلی‌کربنات/H");
    if (!roofIsPoly && plasticRoofBuyArea > 0) addBuy("پلاستیک و پوشش", "پلاستیک ۲۲۰ میکرون UV " + uv + " سقف (بدنه پلی‌کربنات) — فهرست خرید " + plasticListUsed, "مترمربع", "مترمربع", plasticRoofBuyArea, upPlasticM2, "عرض قطعه سقف " + fa(plasticRoofW, 2) + "م؛ خرید " + fa(plasticSections.roof.width, 1) + "×" + fa(plasticSections.roof.len, 0) + "م در " + fa(plasticSections.roof.rolls) + " رول؛ مواد ضدچکه و آنتی‌فوگ", "پلاستیک/پلی‌کربنات/H");
    const aluBranchPrice = (len) => priceOf("aluProfileM", 320000) * len;
    addBuy("پلاستیک و پوشش", "پروفیل H آلومینیوم بدنه (شاخه ۶ متری)", "شاخه ۶ متری", "شاخه", polyHBranches, aluBranchPrice(6), "متراژ کل " + fa(polyHTotalM, 1) + "م (" + (polyModel === "با استفاده از پرت" ? "با بازیافت پرت " + fa(polyHRecycledM, 1) + "م" : "بدون استفاده از پرت") + ")", "پلاستیک/پلی‌کربنات/H");
    addBuy("پلاستیک و پوشش", "پاسار آلومینیوم + پیچ و رول‌پلاک (شاخه ۵ متری)", "شاخه ۵ متری", "شاخه", polyPassBranches, aluBranchPrice(5), "متراژ " + fa(polyPassM, 1) + "م؛ " + fa(polyPassScrews) + " پیچ و رول‌پلاک", "پلاستیک/پلی‌کربنات/H");
    addBuy("پلاستیک و پوشش", "پروفیل F آلومینیوم زیر ناودانی + میخ‌پرچ (شاخه ۵ متری)", "شاخه ۵ متری", "شاخه", polyFBranches, aluBranchPrice(5), "متراژ " + fa(polyFM, 1) + "م؛ " + fa(polyRivets) + " میخ‌پرچ", "پلاستیک/پلی‌کربنات/H");
    addBuy("پلاستیک و پوشش", "نبشی آلومینیوم + پیچ ۶×۳ (شاخه ۶ متری)", "شاخه ۶ متری", "شاخه", polyAngleBranches, aluBranchPrice(6), "متراژ " + fa(polyAngleM, 1) + "م؛ " + fa(polyAngleScrews) + " پیچ", "پلاستیک/پلی‌کربنات/H");
    addBuy("پلاستیک و پوشش", "تسمه آلومینیوم تخت + پیچ ۶×۳ (شاخه ۳ متری)", "شاخه ۳ متری", "شاخه", polyStripBranches, aluBranchPrice(3), "متراژ " + fa(polyStripM, 1) + "م؛ " + fa(polyStripScrews) + " پیچ", "پلاستیک/پلی‌کربنات/H");
    addBuy("پلاستیک و پوشش", "چسب آلومینیوم نواری سر و ته قطعات (رول ۵۰ متری)", "رول", "رول", polyTapeRolls, priceOf("tapeRoll", 1450000), "متراژ " + fa(polyTapeM, 1) + "م (" + (polyModel === "با استفاده از پرت" ? "با پرت بازیافتی" : "بدون پرت") + ")", "پلاستیک/پلی‌کربنات/H");
  }
  if (roofIsPoly) addBuy("پلاستیک و پوشش", "شیت پلی‌کربنات ۶ میل سقف (۲٫۱×۶ متر) — برآورد نیازمند بررسی برش", "شیت ۲٫۱×۶", "شیت", polyRoofSheetsEstimate, upPolySheet, polyRoofEstimateNote, "پلاستیک/پلی‌کربنات/H");
  addBuy("پروفیل پوشش", (isPlasticBody ? "پروفیل H" : "پروفیل U") + " گالوانیزه " + (isPlasticBody ? "۱٫۲۵" : "۱") + " میل (شاخه " + fa(profileBranch) + " متری)", "شاخه", "شاخه", hWallBranches + hFacadeBranches + hArchBranches, priceOf("profileBranchHU", upProfile * profileBranch), "دیواره " + fa(hWallBranches) + " + نما " + fa(hFacadeBranches) + " + روی کمان " + fa(hArchBranches) + " شاخه؛ جمع " + fa(profileHUM, 1) + " متر", "لوله/ورق/پروفیل");
  if (isPad) {
    addBuy("تجهیزات سرمایش و گرمایش", (coolingKind === "cooler" ? "پوشال کولری استاندارد (کولر ۷۰۰۰)" : "پد سلولزی ۱۰ سانت") + " — ارتفاع " + fa(padH, 1) + " متر", "مترمربع", "مترمربع", padRealArea, upPadM2, "طول نصب " + fa(padLen, 1) + " متر تمام‌عرض" + (padWarn ? "؛ انحراف " + fa(padDevPct, 1) + "٪ از مساحت استاندارد" : ""), "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "فن اگزاست " + fanSizeName + " دمپر اتومات پره استیل", "دستگاه", "دستگاه", fans, upFan, "هوادهی طرح " + fa(airflow) + " مترمکعب‌برساعت", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "قاب پد گالوانیزه ۱ میل (بالا و پایین، متر طول سفارشی)", "متر", "متر", padFrameLowerM + padFrameUpperM, priceOf("padFrameM", 285000), "پیچ قاب بالا " + fa(padFrameScrews) + " عدد؛ وزن " + fa(padFrameKg, 1) + " کیلوگرم", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "پمپ پد " + fa(padPumpMotorW) + " وات (" + fa(padPumpHP, 1) + " اسب) خروجی " + fa(padOutletInch) + " اینچ — پیشنهاد بازار", "دستگاه", "دستگاه", 1, priceOf("padPump", 68500000), "دبی طرح " + fa(padDesignFlow, 1) + " لیتر‌بر‌دقیقه؛ هد کل " + fa(padTotalHead, 1) + " متر؛ توان " + fa(padPumpMotorW) + " وات؛ خروجی " + fa(padOutletInch) + " اینچ.", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "منبع پلی‌اتیلن دفن‌شده " + fa(padTankSize) + " لیتر + " + padFloat, "دستگاه", "دستگاه", 1, priceOf("padTank", 68500000), "حجم کاری " + fa(padTankWork) + " لیتر؛ ابعاد " + padTankDims, "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "لوله و اتصالات آب پد (PE" + (padReinforced ? " " + padHeaderSize : " ۴۲") + "، پلیکا ۱۱۰، رایزر و شیرآلات)", "ست", "ست", 1, priceOf("padPlumbingSet", 48500000), (padReinforced ? "هدر " + fa(padHeaderSize) + " بیرونی " + fa(padHeaderM, 1) + "م + " + fa(padRisers32) + " رایزر ۳۲" : "توزیع ۴۲ داخل قاب " + fa(padDist42M, 1) + "م") + "؛ پلیکا " + fa(padPVC110M, 1) + "م؛ " + fa(padHoles) + " سوراخ درجه‌بندی‌شده؛ رایزر اصلی " + fa(padRiserLen, 2) + "م", "فن/پد/پمپ/کوره");
    if (roofExhaustCount > 0) addBuy("تجهیزات سرمایش و گرمایش", "فن تخلیه سقفی ۱×۱ زیر کمان اول", "دستگاه", "دستگاه", roofExhaustCount, priceOf("fan10", 21500000), "نیم فن به‌ازای هر دهانه", "فن/پد/پمپ/کوره");
  }
  if (isFogger) {
    addBuy("تجهیزات سرمایش و گرمایش", "پمپ فشارقوی فوگر سه‌فاز " + fa(fogPumpHP, 1) + " اسب، فشار نامی " + fa(fogRatedP) + " بار", "دستگاه", "دستگاه", 1, fogPumpChoice === "13.5" ? priceOf("fogPump135", 142000000) : priceOf("fogPump20", 198000000), "دبی نامی " + fa(fogRatedFlow, 1) + " لیتر‌بر‌دقیقه؛ فشار کاری " + fa(fogWorkP, 1) + " بار", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "نازل سرامیکی فوگر " + fa(fogNozzleMicron) + " میکرون" + (fogDouble ? " (بدنه دوطرفه)" : " (بدنه تک‌طرفه)"), "عدد", "عدد", fogNozzles, priceOf("fogNozzle", 430000), "دبی هر نازل " + fa(fogNozzleFlow, 3) + " لیتر‌بر‌دقیقه در " + fa(fogPressure) + " بار؛ " + fa(fogLines) + " خط × " + fa(fogStationsPerLine) + " ایستگاه", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "لوله پلی‌آمید شاخه سایز " + fa(fogBranchSize) + " (رول ۵۰ متری)", "رول", "رول", fogBranchRolls, priceOf("paRoll50", 6850000), "متراژ شاخه " + fa(fogBranchM, 1) + " متر در " + fa(fogLines) + " خط", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "لوله پلی‌آمید اصلی سایز " + fa(fogMainSize) + " + رابط اتاقک (رول ۵۰ متری)", "رول", "رول", fogMainRolls + fogLinkRolls, priceOf("paRoll50", 6850000), "اصلی " + fa(fogMainM, 1) + "م + رابط اتاقک " + fa(fogLinkM, 1) + "م (" + (fogChamberAttached ? "اتاقک چسبیده" : "اتاقک جدا " + fa(fogChamberDist, 1) + "م") + ")", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "اتصالات خطوط فوگر (سه‌راهی، ته‌خط، شیر تخلیه، رابط پمپ)", "ست", "ست", 1, priceOf("fogFittingsSet", 18500000), fa(fogLines) + " سه‌راهی ورود خط به اصلی، " + fa(fogLines) + " ته‌خط و شیر شست‌وشو، آویز هر ۳ متر: " + fa(fogHangersBranch) + " عدد", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "ایستگاه فیلتراسیون فوگر (۵ و ۱ میکرون) و اتاقک مه‌پاش", "ست", "ست", 1, priceOf("fogFilterSet", 68500000), "هوزینگ هر مرحله " + fa(fogHousingsPerStage) + " عدد، المنت نصب+یدکی " + fa(fogElements) + " عدد، شیر مکش/درین، گیج کم‌فشار و فشارقوی، چک‌والو، پرشر سوییچ، کلکتور و لوله مکش ۲ متری", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "شیر برقی زون فوگر", "عدد", "عدد", fogZones, priceOf("fogSolenoid", 6850000), fa(fogZones) + " زون؛ دبی هر زون " + fa(fogZoneFlow, 2) + " لیتر‌بر‌دقیقه", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "فن سیرکوله " + circDia, "دستگاه", "دستگاه", circFans, priceOf("circFan", 18500000), "حداقل ۲ فن و ۲۰ بار حجم در ساعت", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "دریچه سقفی دوطرفه + موتورگیربکس اتومات برقی", "خط", "خط", roofVentLines, priceOf("roofVentLine", Leff * priceOf("skylightM", 425000)), "عرض بازشو هر طرف ۱٫۵ متر، طول هر خط " + fa(Leff, 1) + " متر", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "رول‌آپ کناری موتور برقی + توری ضدحشره مش‌ریز", "متر", "متر", rollupM, priceOf("rollupM", 310000), "ارتفاع " + fa(rollupH, 1) + " متر هر دو طرف" + (insectOn ? "؛ توری " + fa(insectRolls) + " رول ۵۰ متری" : ""), "فن/پد/پمپ/کوره");
    if (fogTankOn) addBuy("تجهیزات سرمایش و گرمایش", "منبع ذخیره فوگر روکار " + fa(fogTankSize) + " لیتر + درپوش و فلوتر و شیر توپی", "دستگاه", "دستگاه", 1, priceOf("fogTank", 38500000), "مصرف روزانه اوج " + fa(fogDailyPeak) + " لیتر؛ ذخیره " + fa(num(p.fogStorageDays, 2) || 2, 1) + " روز", "فن/پد/پمپ/کوره");
  }
  if (heatIsFurnace) {
    addBuy("تجهیزات سرمایش و گرمایش", "کوره هوای گرم " + fa(furnaceCapSel) + " kcal/h — " + fuelName + " (بدنه آماده بازار)", "دستگاه", "دستگاه", heatCount, furnaceCapSel >= 300000 ? priceOf("furnace300", 215000000) : priceOf("furnace250", 168000000), "خروجی هر واحد " + fa(heatUnitOut) + " kcal/h؛ بار کل " + fa(heatKcal) + " kcal/h", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "مشعل " + burnerName + " (" + fuelName + ")", "دستگاه", "دستگاه", heatCount, priceOf("burner", 38500000), "متناسب با ظرفیت کوره و سوخت", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "فن حلزونی کوره " + fa(heatFanMotor, 1) + " کیلووات", "دستگاه", "دستگاه", heatCount, priceOf("furnaceFan", 28500000), "هوادهی " + fa(heatFanFlow) + " مترمکعب‌برساعت (" + heatFanOK + ")", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "دودکش قطر " + fa(chimneyDia) + " سانت (متری) + زانو و کلاهک و سکو", "متر", "متر", chimneyM, priceOf("chimneyM", 685000), "طول هر کوره " + fa(chimneyLen, 2) + "م؛ " + fa(chimneyElbows) + " زانو، " + fa(heatCount) + " کلاهک و سکو", "فن/پد/پمپ/کوره");
    addBuy("تجهیزات سرمایش و گرمایش", "ترموستات و سنسور + شیر گاز/سوخت و صافی + پایه کارخانه‌ای", "ست", "ست", heatCount, priceOf("thermostatSet", 9850000), "یک ست برای هر کوره؛ خط سوخت هر کوره ۵ متر", "فن/پد/پمپ/کوره");
    if (ductOn) addBuy("تجهیزات سرمایش و گرمایش", "کانال پلاستیکی سوراخ‌دار استوانه‌ای قطر " + fa(ductDia) + " میلی‌متر (متری)", "متر", "متر", ductM, priceOf("ductM", 165000), fa(ductBranches) + " شاخه × " + fa(realTotalLen, 1) + "م؛ بست هر ۳م: " + fa(ductHangers) + " عدد؛ ته‌خط " + fa(ductBranches) + " عدد", "فن/پد/پمپ/کوره");
  }
  if (concreteMode === "ready") addBuy("مصالح ساختمانی", "بتن آماده عیار ۳۵۰ فونداسیون پایه‌های اصلی", "مترمکعب", "مترمکعب", readyM3, upConcreteM3, fa(Math.round(mainPosts)) + " گودال پایه اصلی (" + fa(mainHoleTotal, 2) + " مترمکعب)", "بتن/بلوک/سیمان");
  addBuy("مصالح ساختمانی", "سیمان (کیسه ۵۰ کیلویی)", "کیسه", "کیسه", cementBags, upCementBag, "جمع سیمان " + fa(Math.round(cementTotalKg)) + " کیلوگرم (بتن در محل " + fa(Math.round(siteCementKg)) + " + ملات و اندود " + fa(Math.round(mortarCementKg + plasterCementKg)) + ")", "بتن/بلوک/سیمان");
  addBuy("مصالح ساختمانی", "ماسه شسته و دوبارشور", "کیلوگرم", "کیلوگرم", washedSandKg, upSandKg, "بتن " + fa(Math.round(concreteSandKg)) + " + ملات و اندود " + fa(Math.round(mortarSandKg + plasterSandKg)) + " کیلوگرم", "بتن/بلوک/سیمان");
  if (siteGravelKg > 0) addBuy("مصالح ساختمانی", "شن بتن", "کیلوگرم", "کیلوگرم", siteGravelKg, upGravelKg, "برای بتن در محل پایه‌های اصلی و نما", "بتن/بلوک/سیمان");
  addBuy("مصالح ساختمانی", "بلوک سیمانی ۳۸×۱۹×۱۹", "عدد", "عدد", blocksTotal, upBlock, "محیط " + fa(perimeter, 1) + "م × " + fa(blockCourses) + " رگه" + (corridorActive ? " (با دیوارهای کوریدور)" : ""), "بتن/بلوک/سیمان");
  if (corridorActive) {
    addBuy("لوله و پروفیل گالوانیزه", "لوله کمان کوریدور ۶۰×۱٫۵ (قطعات ۳ متری)", "قطعه", "قطعه", corrArchPieces, upPipe * 3, fa(corrArchCount) + " کمان × " + fa(corrPiecesPerArch) + " قطعه (قوس " + fa(corrArc, 2) + "م)", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "پایه نمای کوریدور " + mainColSpec, "عدد", "عدد", corrFacadeCount, upProfile * corrFacadeLen, "طول هر پایه " + fa(corrFacadeLen, 2) + "م (دو انتهای کوریدور)", "لوله/ورق/پروفیل");
    addBuy("لوله و پروفیل گالوانیزه", "ساپورت و دستک‌های کوریدور (V، مرکزی و سرانداز)", "متر", "متر", corrArchCount * corridorWIn + corrArchCount * (corrVouter + corrVinner) + corrArchCount * (corrCentral1 + corrCentral2) + corrPurlinM, upPipe32, "ساپورت " + fa(corrArchCount) + "×" + fa(corridorWIn, 1) + "م، دستک V و مرکزی دو عدد در هر کمان، سرانداز " + fa(corrPurlinM, 1) + "م", "لوله/ورق/پروفیل");
    if (isPlasticBody) addBuy("پلاستیک و پوشش", "پلاستیک برآوردی پوشش کوریدور ۲۲۰ میکرون UV " + uv, "مترمربع", "مترمربع", corrPlasticArea, upPlasticM2, "مقدار برآوردی پوشش کوریدور؛ ابعاد قطعات و نحوه سفارش باید با اکسل کنترل شود.", "پلاستیک/پلی‌کربنات/H");
    else addBuy("پلاستیک و پوشش", "شیت پلی‌کربنات پوشش کوریدور", "شیت ۲٫۱×۶", "شیت", corrPolySheets, upPolySheet, "تعداد برآوردی؛ نقشه قطعه‌بندی و امکان استفاده از پرت کنترل نشده است.", "پلاستیک/پلی‌کربنات/H");
    addBuy("ورق و ناودان", "ورق ناودان عرضی کوریدور + سرخط و خروجی", "متر رول", "متر", corrGutterRollM, upSheetGalvKg * 0.5 * 2 * 7.85 / 5.1 * 5.1, "ناودان عرضی تمام‌عرض " + fa(width, 1) + "م در " + fa(corrGutterPieces) + " تکه؛ خروجی لوله ۹۰ به ناودان کوریدور", "لوله/ورق/پروفیل");
    addBuy("پیچ، مهره و واشر", "پیچ‌ومهره اتصالات کوریدور (کمان، دستک، سرتاج، کفی و لوله‌گیر)", "ست", "ست", Math.max(1, Math.round(corrHolderPairs * 2 + (corrArchCount * 2) * 1 + corrHeadPlates * 3)), upBoltSet, "جفت لوله‌گیر " + fa(Math.round(corrHolderPairs)) + "، کفی سرستون " + fa(Math.round(corrHeadPlates)) + " عدد" + (corrHalfCols ? "، نیم‌پایه " + fa(Math.round(corrHalfCols)) + " عدد" : ""), "پیچ و اتصالات");
  }
  addBuy("نصب سازه و تجهیزات", "نصب سازه و تجهیزات", fa(installPct) + "٪ از اقلام انتخابی", "مبلغ مقطوع", 1, installAmount, "به ازای هر مترمربع زیربنا: " + money(installPerM2), "");

  for (let i = buy.length - 1; i >= 0; i--) { if (!inc(buy[i].sec)) buy.splice(i, 1); }
  const buyTotal = buy.reduce((s, b) => s + b.amount, 0);
  const total = subtotal + installAmount;
  return {
    inputs: { includeSections: INC, length, span, bays, gutter, width, area: floorArea, model: p.model, coverBody: p.coverBody, cooling: coolingKind, heating: heatingKind === "none" ? "none" : heatingKind, climate, corridorActive, corridorW: corridorActive ? corridorWIn : 0, gutterSlope: 1, installPct, pipeType, uv, branchLen, archPipe: p.archPipe || "round", Leff, realTotalLen, corrHalfLen, coolingNote, heatDesignT, heatIndoor },
    items, subtotal, installAmount, installPerM2, total, fabAmount: inc("skeleton") ? fabAmount : 0, fabInItems, includeSections: INC, buy, buyTotal,
    meta: {
      skeletonKg: Math.round(skeletonKg), arches: Math.round(archesTotal), supports: Math.round(mainArchesTotal), coverArea: Math.round(isPlasticBody ? plasticBuyArea : polyBuyArea),
      profileM: Math.round(profileHUM), colsTotal: Math.round(mainPosts + facadePostsTotal), concreteVol: xlRound(readyM3 > 0 ? readyM3 : siteMainVol + facadeHoleTotal, 2), blockArea: Math.round(perimeter * 1),
      cooling: isPad ? { padArea: padRealArea, fans, fanCap, avgHours: 3.5, peakHours: 6, padLen: xlRound(padLen, 1), padH, sciArea: sciPadArea, devPct: padDevPct, warn: padWarn, airflow, designFlow: padDesignFlow, pumpHP: padPumpHP, pumpMotorW: padPumpMotorW, outletInch: padOutletInch, totalHead: padTotalHead, pumpNeedsReview: false, padProposals, padAppliedH: padH, sciArea2: sciPadArea, tankSize: padTankSize, tankWork: padTankWork, dailyAvg: padDailyAvg, dailyPeak: padDailyPeak, reinforced: padReinforced } : isFogger ? { nozzles: fogNozzles, flow: fogInstalled, zones: fogZones, pressure: fogPressure, avgHours: num(p.fogAvgHours, 3.5), peakHours: num(p.fogPeakHours, 6), lines: fogLines, stationsPerLine: fogStationsPerLine, pumpHP: fogPumpHP, dailyAvg: fogDailyAvg, dailyPeak: fogDailyPeak, tankSize: fogTankSize, circFans } : {},
      heating: heatIsFurnace ? { kcal: heatKcal, cap: furnaceCapSel, count: heatCount, totalKW: heatTotalKW, coverKW: heatCoverKW, infilKW: heatInfilKW, unitOut: heatUnitOut, fuelDailyAvg, fuelSeason, thumb: heatThumb, fanOK: heatFanOK } : { kcal: heatKcal, cap: furnaceCapSel, count: 0, totalKW: heatTotalKW },
      plastic: { buyArea: plasticBuyArea, listUsed: plasticListUsed, valid: !!plasticListUsed, custom: plasticCustom, kg: plasticKg, areas: { roof: plasticSections.roof.area, facade: plasticSections.facade.area, wall: plasticSections.wall.area }, totals: { list1: plasticValid1 ? plasticTotal1 : null, list2: plasticValid2 ? plasticTotal2 : null }, roofBuyArea: plasticRoofBuyArea, sections: plasticSections },
      poly: { sheets: polySheets, buyArea: polyBuyArea, netArea: polyNetArea, rawArea: polyRawArea, sheetsNoWaste: polySheetsNoWaste, sheetsWithWaste: polySheetsWithWaste, model: polyModel, hTotalM: polyHTotalM, passM: polyPassM, fM: polyFM, angleM: polyAngleM, stripM: polyStripM, tapeM: polyTapeM },
      corridor: corridorActive ? { archCount: corrArchCount, pieces: corrArchPieces, arc: corrArc, halfLen: corrHalfLen, realTotalLen, winLines: corrWinLines, blockEnds: corrBlockEnds, blockFacing: corrBlockFacing } : null,
      materials: { cementBags, blocksTotal, perimeter: xlRound(perimeter, 1), washedSandKg: Math.round(washedSandKg) },
      weight: { archPipe: wArchPipe, support: wSupport, braces: xlRound(wBraceOuter + wBraceInner + wBraceCrown + wBraceSmall + wBracePurlin, 1), purlins: xlRound(wRidge + wMidPurlin, 1), cols: xlRound(wMainCols + wFacadeCols + wHalfCols, 1), corridor: wCorrAll, gutter: gutterKg, sheets: galvSheet2mmKg },
      sheetCut: sheetCutPieces, galvSheets: galvSheet2mmCount,
      archGeo: geo,
    },
  };
}

/* شرح‌های پیش‌فاکتور (مطابق قواعد ثابت: بدون ردیف حمل، ساخت فقط داخل اسکلت، فقط ‎−۱۵°‎ در گرمایش) */
export { defaultPrices };
export function proformaDescriptions38(calc: V38Result, p: V38Inputs): Record<string,string> {
  const m = calc.meta, inp = calc.inputs;
  const sections: Record<string,string> = {};
  sections["اسکلت"] = "اسکلت گالوانیزه گرم " + (inp.model === "spanish" ? "اسپانیایی" : "ایرانی") + " شامل کمان، ساپورت، سرانداز، ناودان و بادبند؛ تمام بست‌ها و اتصالات گالوانیزه با پیچ‌ومهره.";
  sections["پوشش"] = (inp.coverBody === "poly" ? "پوشش پلی‌کربنات دوجداره با ورق‌های ۲٫۱×۶ متر و پروفیل U گالوانیزه" : "پوشش پلاستیکی ۲۲۰ میکرون با UV " + esc(p.uv || "10%") + " و مواد آنتی‌دراپ/آنتی‌فوگ، نصب با پروفیل H گالوانیزه") + "." + (p.skylight ? " پنجره سقفی " + (p.skylightButterfly === false ? "یک‌طرفه" : "پروانه‌ای") + " با موتور گیربکسی در نظر گرفته شده است." : "");
  if (inp.cooling === "pad" || inp.cooling === "cooler") {
    sections["سیستم سرمایشی"] = (inp.cooling === "pad" ? "سیستم فن و پد سلولزی تمام‌عرض با فن‌های اگزاست و پمپ آب" : "سیستم فن و پوشال کولری تمام‌عرض با فن‌های اگزاست و پمپ آب") + "؛ منبع دفن‌شده با " + (inp.area > 3000 ? "فلوتر برقی" : "فلوتر مکانیکی") + "." + (m.cooling.warn ? " چیدمان تمام‌عرض با انحراف " + fa(m.cooling.devPct, 1) + "٪ از مساحت استاندارد حفظ شده است." : "") + (inp.corridorActive ? " کوریدور معکوس مرکزی به عرض " + fa(inp.corridorW) + " متر در این متره لحاظ شده است." : "") + (inp.coolingNote ? " " + inp.coolingNote : "");
  } else if (inp.cooling === "fogger") {
    sections["سیستم سرمایشی"] = "سیستم فوگر فشارقوی با نازل سرامیکی " + esc(p.fogNozzle || "۲۰ میکرون") + "، پمپ فشارقوی، ایستگاه فیلتراسیون دو مرحله‌ای (۵ و ۱ میکرون) و اتاقک پمپ، منبع ذخیره، فن‌های سیرکوله، دریچه سقفی و رول‌آپ کناری با توری ضدحشره.";
  }
  if (inp.heating !== "none" && m.heating.count) {
    sections["سیستم گرمایشی"] = "گرمایش با کوره هوای گرم و کانال پلاستیکی سوراخ‌دار؛ حداقل دمای محاسبه گرمایش " + fa(inp.heatDesignT) + "°C.";
  }
  sections["مصالح"] = "مصالح فونداسیون با بتن عیار ۳۵۰ و دیوار بلوکی یک متری دور سازه با ملات و اندود دوطرفه.";
  sections["نصب سازه و تجهیزات"] = "نصب سازه و تجهیزات اجرایی به مبلغ معادل " + fa(inp.installPct) + "٪ اقلام انتخابی، شامل نصب اسکلت، پوشش و تجهیزات در محل پروژه.";
  return sections;
}
