import { area, type Inputs } from './metrage';
import { heatingModel } from './formulas/heating-model';
import { coolingModel } from './formulas/cooling-model';
import type { Climate, QuoteResult } from './workbook-metrage';

// تعریف‌های استاندارد و تجربی اندازه‌گذاری تجهیزات گلخانه (کیان‌کشت).
// عدد خام از متره می‌آید و این جدول فقط ظرفیت استاندارد بازار و برند ثابت را تعیین می‌کند.
export const STANDARD_EQUIPMENT = {
  burnerKcal: [100000, 150000, 200000, 250000, 300000, 350000, 400000, 500000],
  tankLitres: [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000],
};

// برندهای ثابت شرکت، هم‌راستا با متن پیش‌فاکتورهای قبلی.
export const BRANDS = {
  exhaustFan: 'بیگ پرشین',
  coolingPad: 'کولان سل',
  burner: 'گرم ایران',
  furnace: 'الوند',
};

const fa = (n: number, digits = 0) =>
  new Intl.NumberFormat('fa-IR', { maximumFractionDigits: digits }).format(n);

export interface HeatingSize {
  count: number;
  capacityKcal: number;
  totalKcal: number;
}

// انرژی لازم را به تعداد دستگاه کامل و ظرفیت استاندارد تبدیل می‌کند.
// مثال: ۱۳۸٬۳۳۰ کیلوکالری ← ۱ دستگاه ۱۵۰٬۰۰۰ کیلوکالری.
export function sizeHeatingEquipment(requiredKcal: number): HeatingSize | null {
  if (!Number.isFinite(requiredKcal) || requiredKcal <= 0) return null;
  const sizes = STANDARD_EQUIPMENT.burnerKcal;
  const largest = sizes[sizes.length - 1]!;
  const count = Math.max(1, Math.ceil(requiredKcal / largest - 1e-9));
  const neededPerUnit = requiredKcal / count;
  const capacityKcal = sizes.find((size) => size >= neededPerUnit - 1e-6) ?? largest;
  return { count, capacityKcal, totalKcal: count * capacityKcal };
}

// تعداد فن محاسبه‌شده به دستگاه کامل گرد می‌شود؛ هرگز صفر نمی‌شود.
export function sizeExhaustFans(calculated: number): number {
  if (!Number.isFinite(calculated) || calculated <= 0) return 0;
  return Math.max(1, Math.ceil(calculated - 1e-9));
}

// حجم مخزن به نزدیک‌ترین اندازه استاندارد بالاتر گرد می‌شود.
export function standardTankLitres(calculated: number): number {
  if (!Number.isFinite(calculated) || calculated <= 0) return 0;
  return (
    STANDARD_EQUIPMENT.tankLitres.find((size) => size >= calculated - 1e-6) ??
    Math.ceil(calculated / 500) * 500
  );
}

function heatingCoverLabel(cover: Climate['heatingCover']) {
  return cover === 'polycarbonate' ? 'پلی کربنات' : cover === 'glass' ? 'شیشه' : 'پلاستیک';
}

export interface EquipmentRecommendation {
  id: 'fan' | 'pad' | 'tank' | 'heating';
  group: 'fan' | 'cooling' | 'heating';
  title: string;
  detail: string;
}

// پیشنهاد تجهیزات بر پایهٔ متراژ و اقلیم فعلی، مستقل از اینکه کاربر آن بخش را انتخاب کرده یا نه.
export function equipmentRecommendations(p: Inputs, climate: Climate): EquipmentRecommendation[] {
  const squareMetres = area(p);
  if (!(squareMetres > 0)) return [];
  const recs: EquipmentRecommendation[] = [];
  const areaText = `${fa(squareMetres, 1)} متر مربع`;

  const cooling = coolingModel({
    spans: p.spans,
    length: p.length,
    totalWidth: p.spans * p.width,
    effectiveHeight: climate.effectiveHeight,
    altitude: climate.altitude,
    light: climate.light,
    temperatureRise: climate.temperatureRise,
  });
  const fanCount = sizeExhaustFans(cooling.fans);
  if (fanCount > 0) {
    recs.push({
      id: 'fan',
      group: 'fan',
      title: 'فن اگزاست ۱۴۰×۱۴۰',
      detail: `برای ${areaText}، ${fa(fanCount)} دستگاه فن اگزاست ۱۴۰×۱۴۰ مارک ${BRANDS.exhaustFan} کافی است.`,
    });
  }
  const tankSize = standardTankLitres(cooling.tankVolume);
  if (tankSize > 0) {
    recs.push({
      id: 'pad',
      group: 'cooling',
      title: 'پد سلولزی',
      detail: `پد سلولزی مارک ${BRANDS.coolingPad} به ارتفاع ${fa(cooling.padRollHeight, 0)} متر و سطح ${fa(cooling.padArea, 1)} متر مربع.`,
    });
    recs.push({
      id: 'tank',
      group: 'cooling',
      title: 'منبع آب سرمایش',
      detail: `منبع آب سرمایش ${fa(tankSize)} لیتری (حجم محاسبه‌شده ${fa(Math.ceil(cooling.tankVolume))} لیتر).`,
    });
  }

  if (climate.heatingMode === 'ordinary') {
    const count = Math.max(1, Math.ceil(squareMetres / 800 - 1e-9));
    const power = fa(climate.burnerPower);
    recs.push({
      id: 'heating',
      group: 'heating',
      title: 'مشعل و کوره هوای گرم',
      detail: `${fa(count)} دستگاه مشعل گازی ${power} کیلوکالری مارک ${BRANDS.burner} و ${fa(count)} دستگاه کوره هوای گرم ${power} کیلوکالری مارک ${BRANDS.furnace} (هر ۸۰۰ متر مربع یک دستگاه).`,
    });
  } else {
    const model = heatingModel({
      length: p.length,
      totalWidth: p.spans * p.width,
      coverType: heatingCoverLabel(climate.heatingCover),
      outsideTemperature: climate.outsideTemperature,
      burnerPower: climate.burnerPower,
    });
    const sized = sizeHeatingEquipment(model.requiredEnergy);
    if (sized) {
      const power = fa(sized.capacityKcal);
      recs.push({
        id: 'heating',
        group: 'heating',
        title: 'مشعل و کوره هوای گرم',
        detail: `برای ${areaText}، ${fa(sized.count)} دستگاه مشعل گازی ${power} کیلوکالری مارک ${BRANDS.burner} و ${fa(sized.count)} دستگاه کوره هوای گرم ${power} کیلوکالری مارک ${BRANDS.furnace} پیشنهاد می‌شود.`,
      });
    }
  }
  return recs;
}

// متن آمادهٔ گرمایش برای پیش‌فاکتور از روی خود اقلام متره‌شده.
export function heatingEquipmentText(burner?: { qty: number; capacityKcal: number }, furnace?: { qty: number; capacityKcal: number }) {
  const parts: string[] = [];
  if (burner) {
    parts.push(
      `${fa(burner.qty, Number.isInteger(burner.qty) ? 0 : 2)} دستگاه مشعل گازی ${fa(burner.capacityKcal)} کیلوکالری مارک ${BRANDS.burner}`,
    );
  }
  if (furnace) {
    parts.push(
      `${fa(furnace.qty, Number.isInteger(furnace.qty) ? 0 : 2)} دستگاه کوره هوای گرم ${fa(furnace.capacityKcal)} کیلوکالری مارک ${BRANDS.furnace}`,
    );
  }
  return parts.join(' و ');
}

// فقط برای اطمینان از سازگاری نوع خروجی متره با پیشنهادها.
export type RecommendationQuote = Pick<QuoteResult, 'squareMetres'>;
