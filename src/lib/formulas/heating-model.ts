// مدل تمیز گرمایش (مشعل و کوره).
export type CoverType = 'شیشه' | 'پلی کربنات' | 'پلاستیک';

export interface HeatingInputs { length: number; totalWidth: number; coverType: string; outsideTemperature: number; burnerPower: number }

const COVER_FACTOR: Record<string, number> = { 'شیشه': 8, 'پلی کربنات': 6, 'پلاستیک': 7 };
// دمای بیرون از ۱۲- تا ۲۰- در نظر گرفته می‌شود و ضریب اضافهٔ سرما هر درجه ۰٫۰۱ است
// (۱۴-: ۰٫۰۲ ، ۱۶-: ۰٫۰۴ ، ۱۸-: ۰٫۰۶ ، ۲۰-: ۰٫۰۸ مثل جدول اکسل، ولی برای همهٔ دماها پیوسته).
export const MILDEST_TEMPERATURE = -12, COLDEST_TEMPERATURE = -20;
export const coldFactor = (t: number) => (MILDEST_TEMPERATURE - Math.min(MILDEST_TEMPERATURE, Math.max(COLDEST_TEMPERATURE, t))) * 0.01;
const CROP_AREA_FACTOR = 1.7, WIND_FACTOR = 0.18, UNIT_FACTOR = 0.86, TARGET_TEMPERATURE = 18, BURNER_AREA_SHARE = 0.8;

export function heatingModel(i: HeatingInputs) {
  const area = i.totalWidth * i.length;
  const coverFactor = COVER_FACTOR[i.coverType] ?? 0;
  const cold = coldFactor(i.outsideTemperature);
  const temperatureDelta = TARGET_TEMPERATURE - i.outsideTemperature;
  const burnerArea = area * BURNER_AREA_SHARE;
  const burnerShare = area ? burnerArea / area : 0;
  const baseLoad = area * CROP_AREA_FACTOR * coverFactor * temperatureDelta;
  const totalLoad = (baseLoad * cold + baseLoad) + (baseLoad * WIND_FACTOR + baseLoad);
  const requiredEnergy = totalLoad * UNIT_FACTOR * burnerShare;
  const burnerCount = i.burnerPower ? requiredEnergy / i.burnerPower : 0;
  const areaOver800 = area / 800;   // کاربرد این ردیف در اکسل نامشخص است
  return { length: i.length, totalWidth: i.totalWidth, area, coverFactor, coldFactor: cold, temperatureDelta, burnerArea, burnerShare, baseLoad, totalLoad, requiredEnergy, burnerCount, areaOver800 };
}
export type HeatingModel = ReturnType<typeof heatingModel>;
