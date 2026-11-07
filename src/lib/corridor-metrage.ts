import type { Inputs } from './metrage';
import { corridorDoubleWindow, corridorWidth } from './greenhouse-layout';

export function corridorInputs(p: Inputs): Inputs {
  return { ...p, spans: 1, width: corridorWidth(p), length: p.spans * p.width,
    reverseCorridor: false, skylight: true, skylightSpans: 1, skylightButterfly: corridorDoubleWindow(p.length) };
}