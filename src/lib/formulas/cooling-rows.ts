// ردیف‌های شیت سرمایش (پد و فن) بر پایهٔ coolingModel.
import type { FormulaContext, FormulaRow } from './formula-engine';
import { coolingModel, type CoolingModel } from './cooling-model';

const memo = new WeakMap<FormulaContext, CoolingModel>();
const modelOf = (c: FormulaContext, _sheet: 'cooling'): CoolingModel => {
  let m = memo.get(c);
  if (!m) memo.set(c, (m = coolingModel({
    spans: c.n(c.v('closed!L2')), length: c.n(c.v('closed!P2')), totalWidth: c.n(c.v('closed!O2')),
    effectiveHeight: c.n(c.v('cooling!L6')), altitude: c.n(c.v('cooling!L7')), light: c.n(c.v('cooling!L8')), temperatureRise: c.n(c.v('cooling!L9')),
  })));
  return m;
};

const build = (sheet: 'cooling'): FormulaRow[] => {
  const q = (id: string, name: string, text: string, key: keyof CoolingModel): FormulaRow => ({ id: `${sheet}!${id}`, name, text, f: c => modelOf(c, sheet)[key] });
  return [
  q("D7", "ضریب تصحیح ارتفاع", "ضریب جدولی بر اساس ارتفاع از سطح دریا (از ۱ تا ۱٫۳۶)", "altFactor"),
  q("D8", "ضریب تصحیح لوکس نوری منطقه", "ضریب جدولی بر اساس شدت نور منطقه (کمتر از ۵۰ برابر ۰٫۸)", "lightF"),
  q("D9", "ضریب تصحیح تغییر دمای پد تا فن", "ضریب جدولی بر اساس اختلاف دمای پد تا فن (بالاتر از ۵٫۵ برابر ۰٫۵)", "tempF"),
  q("D10", "تصحیح فاصله فن پد", "طول بیش از ۳۰: ۱ ، تا ۳۰: ۱٫۰۴", "distF"),
  q("I2", "", "سطح پد نهایی", "padArea"),
  q("I3", "قاب پد سه تکه گالوانیزه", "عرض کل دهانه ها", "framePipe"),
  q("I4", "لوله 63", "عرض کل دهانه ها+6", "pipe63"),
  q("I5", "لوله 32", "عرض کل دهانه ها", "pipe32"),
  q("I7", "لوله 110 پلیکا", "عرض کل دهانه ها+6", "pipe110"),
  q("I8", "تعداد فن ۱۴۰×۱۴۰ (سرمایش)", "طول بیش از ۳۰: فن‌های «دور» ، وگرنه «نزدیک» ؛ همیشه دست‌کم ۱", "fans"),
  q("I9", "فن اگزاست ۱×۱ بالای قوس (آیتم تهویه)", "یکی برای هر دهانه", "exhaustFans"),
  q("I11", "خرطومی خروجی", "(عرض کل دهانه ها÷3)", "hose"),
  q("I16", "تعداد قاب زیر فن ها", "تعداد فن+تعداد فن تخلیه", "fanFrames"),
  q("I17", "تعدادشاخه 32 2میل", "((عرض کل دهانه ها×1.01)×2)÷6", "pipe32Sticks"),
  q("I18", "تعدادشاخه32 1.5میل", "متراژ دستک رول آپ÷6", "rollBraceSticks"),
  q("I19", "تعداد بست پلاستیک کش", "تعداد دستک", "rollSupports"),
  q("I20", "کیلو گرم پلاستیک رول آپ", "متراژپلاستیک رول آپ×0.24", "rollPlasticKg"),
  q("I21", "زانو 63", "1×3", "elbow63"),
  q("I22", "رانو 110 پلیکا", "زانو 63", "elbow63"),
  q("I23", "بست نگهدارنده لوله 110 پلیکا", "لوله 110 پلیکا÷2", "pipe110Clamps"),
  q("I25", "تعداد فن سیرکوله ۶۰ (آیتم تهویه)", "یکی برای هر دهانه", "circulationFans"),
  q("I24", "شیر گازی", "لوله 32÷7", "gasValves"),
  q("K20", "کیلو گرم پلاستیک رول آپ", "ارتفاع پد بیش از ۱٫۵: ۲ ، بین ۱ و ۱٫۵: ۱٫۵ ، وگرنه ۱", "padRollHeight"),
  q("L1", "تعداد اسپان", "سازه بدون پنجره: L2", "spans"),
  q("L2", "طول گلخانه", "سازه بدون پنجره: P2", "length"),
  q("L3", "عرض کل دهانه ها", "سازه بدون پنجره: O2", "totalWidth"),
  q("L15", "حجم زیرساپورت", "عرض کل دهانه ها×طول گلخانه×ارتفاع مفید", "volume"),
  q("L16", "حجم هوا 1", "حجم زیرساپورت×ضریب تصحیح ارتفاع×ضریب تصحیح لوکس نوری منطقه×ضریب تصحیح تغییر دمای پد تا فن", "airVolumeNear"),
  q("L17", "حجم هوا 2", "حجم زیرساپورت×تصحیح فاصله فن پد", "airVolumeFar"),
  q("L18", "تعداد فن مورد نیاز اگر فاصله ی بین فن وپد 30 به پایین باشد", "حجم هوا 1÷700", "fansNear"),
  q("L19", "تعداد فن مورد نیاز اگر فاصله ی بین فن وپد 30 به بالا باشد", "حجم هوا 2÷700", "fansFar"),
  q("L20", "مساحت پد مورد نیاز", "حجم هوا 2÷73", "padAreaNeeded"),
  q("L21", "ارتفاع پد", "مساحت پد مورد نیاز÷عرض کل دهانه ها", "padHeight"),
  q("L22", "سطح پد نهایی", "عرض کل دهانه ها×کیلو گرم پلاستیک رول آپ", "padArea"),
  q("L24", "حجم مخزن آب", "سطح پد نهایی×30.5", "tankVolume"),
  q("L26", "تعداد دستک", "(عرض کل دهانه ها÷2.5)+2", "rollSupports"),
  q("L27", "متراژ دستک رول آپ", "(کیلو گرم پلاستیک رول آپ×2.6)×تعداد دستک", "rollBraceMetres"),
  q("L28", "متراژپلاستیک رول آپ", "(کیلو گرم پلاستیک رول آپ×2.6)×عرض کل دهانه ها", "rollPlasticMetres"),
  // ── مقدارهای ثابت و ورودی‌ها ──
  { id: `${sheet}!D3`, name: "شاخص عبور جریان هوا به ازای هرمتر مربع از سطح پد", value: 73 },
  { id: `${sheet}!D5`, name: "شاخص حجم تانک", value: 30.5 },
  { id: `${sheet}!I6`, name: "", value: 1 },
  { id: `${sheet}!I10`, name: "پمپ", value: 1 },
  { id: `${sheet}!I12`, name: "ته خط پلیکا", value: 1 },
  { id: `${sheet}!I13`, name: "ته خط 63", value: 1 },
  { id: `${sheet}!I14`, name: "ته خط 32", value: 2 },
  { id: `${sheet}!I15`, name: "موتور رول آپ", value: 1 },
  { id: `${sheet}!L6`, name: "ارتفاع مفید", input: "effectiveHeight" },
  { id: `${sheet}!L7`, name: "ارتفاع از سطح دریا", input: "altitude" },
  { id: `${sheet}!L8`, name: "شدت نور منطقه", input: "light" },
  { id: `${sheet}!L9`, name: "اختلاف دمای پد تا فن", input: "temperatureRise" },
  { id: `${sheet}!L12`, name: "فن 1.4*1.4 دو اسب", value: 700 },
  ];
};
export const coolingRows = build('cooling');
