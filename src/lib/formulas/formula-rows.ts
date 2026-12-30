// فرمول‌های اختصاصی متره‌یار کیان کشت.
// هر ردیف: شناسه، نام، رابطه قابل‌خواندن (text) و محاسبه (f).
// برای اصلاح یک رابطه فقط f و text همان ردیف را تغییر دهید.

import type { FormulaRow } from "./formula-engine";
import { closedRows } from "./closed-rows";
import { win1Rows, win2Rows } from "./window-rows";
import { coverRows } from "./cover-rows";
import { coolingRows } from "./cooling-rows";
import { heatingRows } from "./heating-rows";

export const formulaRows: FormulaRow[] = [
  // ── شیت‌های بازنویسی‌شده: هر کدام مدل تمیز خودش را دارد ──
  ...closedRows,
  ...win1Rows,
  ...win2Rows,
  ...coverRows,
  ...coolingRows,
  ...heatingRows,
  // ── شیت‌های باقی‌مانده (مه‌پاش و ورودی‌های پایه) ──
  // ── ورودی‌ها ──
  { id: "base!J21", name: "ارتفاع تا زیر گاتر", input: "columnHeight" },
  { id: "base!K21", name: "عرض کل", input: "totalWidth" },
  { id: "base!L21", name: "طول گلخانه", input: "length" },
  { id: "base!M21", name: "عرض دهانه", input: "spanWidth" },
  { id: "base!coveringMaterial", name: "نوع پوشش", input: "coveringMaterial" },
  // ── سازه بدون پنجره ──
  // ── سازه با پنجره یک‌طرفه ──
  // ── سازه با پنجره دوطرفه ──
  // ── پوشش ──
  // ── سرمایش ──
  // ── گرمایش ──
  // ── مه‌پاش ──
  { id: "mist!M3", name: "تعداد خط", text: "«تعداد اسپان»×2", f: c => c.n(c.v('mist!P3')) * c.n(2) },
  { id: "mist!M4", name: "تعداد پایه نازل", text: "(«طول گلخانه»×«تعداد خط»)÷2", f: c => c.n((c.n(c.v('mist!P4')) * c.n(c.v('mist!M3')))) / c.n(2) },
  { id: "mist!M5", name: "تعداد نازل", text: "«تعداد پایه نازل»×2", f: c => c.n(c.v('mist!M4')) * c.n(2) },
  { id: "mist!M6", name: "تعداد سه راه", text: "«تعداد خط»", f: c => c.v('mist!M3') },
  { id: "mist!M7", name: "تعداد ته خط", text: "«تعداد خط»", f: c => c.v('mist!M3') },
  { id: "mist!M8", name: "متراژ شلنگ", text: "(«تعداد خط»×«طول گلخانه»)+«عرض کل دهانه ها»+«ارتفاع تا زیر گاتر»", f: c => c.n(c.n((c.n(c.v('mist!M3')) * c.n(c.v('mist!P4')))) + c.n(c.v('mist!P5'))) + c.n(c.v('mist!P6')) },
  { id: "mist!M9", name: "تعداد پرس شلنگ", text: "«تعداد ته خط»+«تعداد سه راه»+(«تعداد پایه نازل»×2)+1", f: c => c.n(c.n(c.n(c.v('mist!M7')) + c.n(c.v('mist!M6'))) + c.n((c.n(c.v('mist!M4')) * c.n(2)))) + c.n(c.v('mist!M11')) },
  { id: "mist!M10", name: "فیلتر خط", text: "1", f: c => c.v('mist!M11') },
  { id: "mist!M11", name: "پمپ کارواش", value: 1 },
  { id: "mist!M12", name: "اتصالات شلنگ به پمپ", text: "1", f: c => c.v('mist!M11') },
  { id: "mist!M13", name: "تایمر دیجیتال پمپ", text: "1", f: c => c.v('mist!M11') },
  { id: "mist!M14", name: "منبع آب", text: "1", f: c => c.v('mist!M11') },
  { id: "mist!P3", name: "تعداد اسپان", text: "«سازه بدون پنجره: L2»", f: c => c.v('closed!L2') },
  { id: "mist!P4", name: "طول گلخانه", text: "«سازه بدون پنجره: P2»", f: c => c.v('closed!P2') },
  { id: "mist!P5", name: "عرض کل دهانه ها", text: "«سازه بدون پنجره: O2»", f: c => c.v('closed!O2') },
  { id: "mist!P6", name: "ارتفاع تا زیر گاتر", text: "«سازه بدون پنجره: N2»", f: c => c.v('closed!N2') },
];
