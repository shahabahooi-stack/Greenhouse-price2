// ردیف‌های شیت گرمایش بر پایهٔ heatingModel.
import type { FormulaContext, FormulaRow } from './formula-engine';
import { heatingModel, type HeatingModel } from './heating-model';

const memo = new WeakMap<FormulaContext, HeatingModel>();
const modelOf = (c: FormulaContext, _sheet: 'heating'): HeatingModel => {
  let m = memo.get(c);
  if (!m) memo.set(c, (m = heatingModel({
    length: c.n(c.v('closed!P2')), totalWidth: c.n(c.v('closed!O2')),
    coverType: String(c.v('heating!N5') ?? ''), outsideTemperature: c.n(c.v('heating!N7')), burnerPower: c.n(c.v('heating!M11')),
  })));
  return m;
};

const build = (sheet: 'heating'): FormulaRow[] => {
  const q = (id: string, name: string, text: string, key: keyof HeatingModel): FormulaRow => ({ id: `${sheet}!${id}`, name, text, f: c => modelOf(c, sheet)[key] });
  return [
  q("H11", "", "M2÷800", "areaOver800"),
  q("J3", "تعداد کوره مورد نیاز", "میزان کل انرژی مورد نیاز کیلو وات÷توان مشعل", "burnerCount"),
  q("L2", "", "M2×0.8", "burnerArea"),
  q("M2", "", "O2×N2", "area"),
  q("M5", "پلاستیک", "شیشه ۸ ، پلی کربنات ۶ ، پلاستیک ۷", "coverFactor"),
  q("M7", "ضریب حداقل دما در کمینه", "هر درجه سردتر از ۱۲- برابر ۰٫۰۱ (تا ۲۰-)", "coldFactor"),
  q("M8", "دما در کمینه (دمای حداقل-دمای بیرون)", "(18-(حداقل دمای بیرون))", "temperatureDelta"),
  q("M10", "مشعل 300هزار", "L2÷M2", "burnerShare"),
  q("M14", "", "(M2×1.7×پلاستیک×دما در کمینه (دمای حداقل-دمای بیرون))", "baseLoad"),
  q("M15", "میزان کل انرژی مورد نیاز وات بر مترمربع", "((M14×ضریب حداقل دما در کمینه)+M14)+((M14×0.18)+M14)", "totalLoad"),
  q("M16", "میزان کل انرژی مورد نیاز کیلو وات", "میزان کل انرژی مورد نیاز وات بر مترمربع×0.86×مشعل 300هزار", "requiredEnergy"),
  q("N2", "", "سازه بدون پنجره: P2", "length"),
  q("O2", "", "سازه بدون پنجره: O2", "totalWidth"),
  // ── مقدارهای ثابت و ورودی‌ها ──
  { id: `${sheet}!M6`, name: "ضریب سطح زیر کشت", value: 1.7 },
  { id: `${sheet}!M9`, name: "ضریب سرعت باد", value: 0.18 },
  { id: `${sheet}!M11`, name: "توان مشعل", input: "burnerPower" },
  { id: `${sheet}!M12`, name: "مشعل 150 هزار", value: 0.86 },
  { id: `${sheet}!N5`, name: "نوع پوشش گرمایش", input: "heatingCover" },
  { id: `${sheet}!N7`, name: "حداقل دمای بیرون", input: "outsideTemperature" },
  { id: `${sheet}!R4`, name: "پلاستیک", value: 7 },
  { id: `${sheet}!R5`, name: "پلی کربنات", value: 6 },
  { id: `${sheet}!R6`, name: "شیشه", value: 8 },
  { id: `${sheet}!S4`, name: "", value: "پلاستیک" },
  { id: `${sheet}!S5`, name: "", value: "پلی کربنات" },
  { id: `${sheet}!S6`, name: "", value: "شیشه" },
  { id: `${sheet}!S13`, name: "", value: 0.02 },
  { id: `${sheet}!S14`, name: "", value: 0.04 },
  { id: `${sheet}!S15`, name: "", value: 0.06 },
  { id: `${sheet}!S16`, name: "", value: 0.08 },
  { id: `${sheet}!T13`, name: "", value: -14 },
  { id: `${sheet}!T14`, name: "", value: -16 },
  { id: `${sheet}!T15`, name: "", value: -18 },
  { id: `${sheet}!T16`, name: "", value: -20 },
  ];
};
export const heatingRows = build('heating');
