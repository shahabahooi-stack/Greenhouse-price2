// مدل تمیز سرمایش (پد و فن). ضریب‌های جدولی به‌جای ۹ شرط تو در تو، جدول مرتب هستند.

export interface CoolingInputs {
  spans: number; length: number; totalWidth: number;
  effectiveHeight: number; altitude: number; light: number; temperatureRise: number;
}

export const PAD_AIRFLOW_PER_M2 = 73;   // شاخص عبور هوا به ازای هر متر مربع پد
export const TANK_LITRES_PER_PAD_M2 = 30.5;
export const FAN_CAPACITY = 700;        // فن 1.4×1.4 دو اسب
const PLASTIC_KG_PER_M2 = 0.24;

// ضریب ارتفاع از سطح دریا: بالاتر از هر آستانه یعنی ضریب همان ردیف
const ALTITUDE_TIERS: [number, number][] = [[2400, 1.36], [2100, 1.3], [1800, 1.25], [1500, 1.2], [1200, 1.16], [900, 1.12], [600, 1.08], [300, 1.04]];
export const altitudeFactor = (a: number) => ALTITUDE_TIERS.find(([min]) => a >= min)?.[1] ?? 1;

// ضریب نور منطقه. هر نور کمتر از ۵۰ ضریب ۰٫۸ می‌گیرد (در اکسل بین ۴۵ و ۵۰ تعریف نشده بود و فن صفر می‌شد).
const LIGHT_TIERS: [number, number][] = [[86, 1.6], [80, 1.5], [75, 1.4], [70, 1.3], [65, 1.2], [60, 1.1], [55, 1], [50, 0.9]];
export const lightFactor = (l: number) => LIGHT_TIERS.find(([min]) => l >= min)?.[1] ?? 0.8;

// ضریب اختلاف دمای پد تا فن. بالاتر از ۵٫۵ ضریب ۰٫۵ می‌گیرد (در اکسل ردیف آخر اشتباهاً «کمتر از ۵٫۵» نوشته شده بود و فن صفر می‌شد).
const TEMP_TIERS: [number, number][] = [[2, 1.75], [2.8, 1.4], [3.3, 1.17], [3.9, 1], [4.5, 0.88], [5, 0.78], [5.5, 0.7]];
export const temperatureFactor = (d: number) => TEMP_TIERS.find(([max]) => d <= max)?.[1] ?? 0.5;

// ضریب فاصلهٔ فن تا پد: طول بیش از ۳۰ متر ۱ و تا ۳۰ متر ۱٫۰۴ (در اکسل طول دقیقاً ۳۰ صفر می‌شد).
export const distanceFactor = (length: number) => (length > 30 ? 1 : 1.04);

export function coolingModel(i: CoolingInputs) {
  const { spans, length: L, totalWidth: W } = i;
  const volume = W * L * i.effectiveHeight;
  const altFactor = altitudeFactor(i.altitude), lightF = lightFactor(i.light);
  const tempF = temperatureFactor(i.temperatureRise), distF = distanceFactor(L);
  const airVolumeNear = volume * altFactor * lightF * tempF;   // فاصلهٔ فن تا پد ۳۰ و کمتر
  const airVolumeFar = volume * distF;                          // فاصلهٔ فن تا پد بیش از ۳۰
  const fansNear = airVolumeNear / FAN_CAPACITY;
  const fansFar = airVolumeFar / FAN_CAPACITY;
  const padAreaNeeded = airVolumeFar / PAD_AIRFLOW_PER_M2;
  const padHeight = padAreaNeeded / W;
  // ارتفاع واقعی پد: ۱ ، ۱٫۵ یا ۲ متر
  const padRollHeight = padHeight > 1.5 ? 2 : padHeight > 1 ? 1.5 : 1;
  const padArea = W * padRollHeight;
  const tankVolume = padArea * TANK_LITRES_PER_PAD_M2;
  const rollSupports = W / 2.5 + 2;
  const rollBraceMetres = padRollHeight * 2.6 * rollSupports;
  const rollPlasticMetres = padRollHeight * 2.6 * W;
  // تعداد فن ۱۴۰×۱۴۰: طول بیش از ۳۰ از حجم «دور» و بقیه از حجم «نزدیک». همیشه دست‌کم ۱ فن (در اکسل بین ۲۸ و ۳۰ صفر می‌شد).
  const fans = volume > 0 ? Math.max(1, L > 30 ? fansFar : fansNear) : 0;
  const exhaustFans = spans * 1;          // فن اگزاست ۱×۱ بالای قوس، یکی برای هر دهانه (آیتم تهویه)
  const circulationFans = spans * 1;     // فن سیرکولهٔ ۶۰، یکی برای هر دهانه (آیتم تهویه)
  return {
    spans, length: L, totalWidth: W, altFactor, lightF, tempF, distF, volume, airVolumeNear, airVolumeFar, fansNear, fansFar,
    padAreaNeeded, padHeight, padRollHeight, padArea, tankVolume, rollSupports, rollBraceMetres, rollPlasticMetres, fans, exhaustFans, circulationFans,
    fanFrames: fans + exhaustFans, framePipe: W, pipe63: W + 6, pipe32: W, pipe110: W + 6, hose: W / 3,
    pipe32Sticks: (W * 1.01 * 2) / 6, rollBraceSticks: rollBraceMetres / 6, rollPlasticKg: rollPlasticMetres * PLASTIC_KG_PER_M2,
    elbow63: 1 * 3, pipe110Clamps: (W + 6) / 2, gasValves: W / 7,
  };
}
export type CoolingModel = ReturnType<typeof coolingModel>;
