import { formulaRows } from './formula-rows';

export type Cell = number | string | boolean;
export interface FormulaContext {
  v: (id: string) => Cell;
  n: (x: Cell) => number;
  eq: (a: Cell, b: Cell, op: string) => boolean;
  sum: (...xs: Cell[]) => number;
  truthy: (x: Cell) => boolean;
}
export type FormulaRow =
  | { id: string; name: string; input: string }
  | { id: string; name: string; value: Cell }
  | { id: string; name: string; text: string; f: (c: FormulaContext) => Cell };

export interface FormulaInputs {
  columnHeight: number; totalWidth: number; length: number; spanWidth: number;
  effectiveHeight: number; altitude: number; light: number; temperatureRise: number;
  heatingCover: string; outsideTemperature: number; burnerPower: number;
  coveringMaterial: string;
}

const num = (x: Cell) => typeof x === 'number' ? (Number.isFinite(x) ? x : 0) : typeof x === 'boolean' ? (x ? 1 : 0) : 0;

/** Evaluates the company formula table lazily; unknown or blank cells are zero. */
export function createFormulaSheet(inputs: FormulaInputs, rows: FormulaRow[] = formulaRows) {
  const rowsById = new Map(rows.map(row => [row.id, row]));
  const cache = new Map<string, Cell>();
  const errors = new Set<string>();
  const ctx: FormulaContext = {
    v: id => value(id),
    n: num,
    truthy: x => typeof x === 'string' ? x !== '' : num(x) !== 0,
    sum: (...xs) => xs.reduce<number>((s, x) => s + num(x), 0),
    eq: (a, b, op) => {
      if (op === '===' || op === '!==') {
        const same = typeof a === 'string' || typeof b === 'string' ? String(a) === String(b) : num(a) === num(b);
        return op === '===' ? same : !same;
      }
      const x = num(a), y = num(b);
      return op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y;
    },
  };
  function value(id: string): Cell {
    const hit = cache.get(id);
    if (hit !== undefined) return hit;
    const row = rowsById.get(id);
    let out: Cell = 0;
    if (row && 'input' in row) out = inputs[row.input as keyof FormulaInputs];
    else if (row && 'value' in row) out = row.value;
    else if (row && 'f' in row) {
      out = row.f(ctx);
      if (typeof out === 'number' && !Number.isFinite(out)) { errors.add(row.name || id); out = 0; }
    }
    cache.set(id, out);
    return out;
  }
  return {
    read: (id: string) => num(value(id)),
    /** Readable relation shown beside each quantity. */
    text: (id: string) => { const row = rowsById.get(id); return row && 'text' in row ? row.text : row && 'value' in row ? String(row.value) : ''; },
    name: (id: string) => rowsById.get(id)?.name ?? '',
    errors: () => [...errors],
  };
}
