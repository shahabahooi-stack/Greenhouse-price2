import type { Inputs } from './metrage';
import { corridorDoubleWindow, corridorWidth } from './greenhouse-layout';

export function corridorTitle(p: Inputs): string {
  const width = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(corridorWidth(p));
  return `کوریدور معکوس عرض ${width} متر با پنجره سقفی ${corridorDoubleWindow(p.length) ? 'بال‌کبوتری' : 'یک‌طرفه'}`;
}

export function corridorInputs(p: Inputs): Inputs {
  return { ...p, spans: 1, width: corridorWidth(p), length: p.spans * p.width,
    reverseCorridor: false, skylight: true, skylightSpans: 1, skylightButterfly: corridorDoubleWindow(p.length) };
}