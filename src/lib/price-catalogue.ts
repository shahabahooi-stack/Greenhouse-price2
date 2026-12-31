import type { PriceField } from './metal-material';

export const priceSections = [
  { id: 'structure', title: 'اسکلت و اتصالات', groups: ['نرخ مشترک آبکاری ۲ میل', 'ورق گالوانیزه و ناودان', 'لوله‌ها و کمان‌ها', 'پروفیل‌ها و ستون‌ها', 'میلگرد و بادبندها', 'پیچ، مهره و واشر', 'بست‌ها و کرپی‌ها', 'کفی، بوشن و سایر اتصالات', 'پنجره سقفی و محرک‌ها', 'وزن واحد لوله و پروفیل'] },
  { id: 'cover', title: 'پوشش و تثبیت پلاستیک', groups: ['پلاستیک و پلی‌کربنات', 'پروفیل و آلومینیوم پوشش', 'پیچ، بست و فنر پوشش'] },
  { id: 'cooling', title: 'سرمایش و مدار آب', groups: ['پد و قاب پد', 'مخزن و پمپ', 'لوله‌های آب و تخلیه', 'شیرآلات و اتصالات آب'] },
  { id: 'fan', title: 'تهویه و فن‌ها', groups: ['فن‌ها', 'قاب و متعلقات فن'] },
  { id: 'rollup', title: 'رول آپ', groups: ['موتور رول آپ', 'لوله رول آپ', 'پلاستیک و بست رول آپ'] },
  { id: 'heating', title: 'گرمایش', groups: ['مشعل و کوره'] },
  { id: 'mist', title: 'مه‌پاش', groups: ['نازل و پایه', 'شلنگ و اتصالات', 'پمپ و فیلتر', 'کنترل و تایمر'] },
  { id: 'construction', title: 'مصالح ساختمانی و فونداسیون', groups: ['بتن و بلوک'] },
  { id: 'services', title: 'نصب، ساخت و حمل', groups: ['نصب', 'ساخت و حمل'] },
  { id: 'other', title: 'سایر اقلام نیازمند تعیین دسته', groups: ['سایر اقلام'] },
] as const;

function structureGroup(title: string): number {
  title = title.replace(/\s*—\s*(ورق فابریک|آبکاری‌شده).*$/, '');
  if (/ورق|ناودان|آببند/.test(title)) return 1;
  if (/پیچ|مهره|واشر/.test(title)) return 5;
  if (/بست|کرپی|لوله‌گیر|یست|قفل|فنر/.test(title)) return 6;
  if (/موتور|ریل|چرخ|پنجره/.test(title)) return 8;
  if (/میلگرد|بادبند|مورب/.test(title)) return 4;
  if (/پروفیل|ستون|سرستون|نما/.test(title) && !/کفی/.test(title)) return 3;
  if (/لوله|کمان|سرانداز|دستک|ساپورتر/.test(title)) return 2;
  return 7;
}

export function priceCategory(field: PriceField): [string, number] {
  const key = field.key.replace(/__(factory|plated)$/, '');
  if (key === '__sheet_density') return ['structure', 9];
  if (/^__sheet_[236]mm$/.test(key)) return ['structure', 1];
  if (key === '__connector_pipe42') return ['structure', 2];
  if (key === '__connector_bolt10_5') return ['structure', 5];
  if (key.endsWith('__kg_per_metre')) return ['structure', 9];
  if (key === '__metal_plated_2mm') return ['structure', 0];
  if (key.startsWith('__rollup_pipe_')) return ['rollup', 1];
  const cell = /^__excel_([AEI])(\d+)$/.exec(key);
  if (cell?.[1] === 'A' || key.startsWith('__excel_structure_')) return ['structure', structureGroup(field.title)];
  if (cell?.[1] === 'E') {
    const row = Number(cell[2]);
    if (row >= 39) return ['cover', row === 39 || row === 43 ? 0 : row === 40 ? 1 : 2];
    if (row === 9 || row === 10) return ['fan', 0];
    if (row === 17) return ['fan', 1];
    if (row === 16) return ['rollup', 0];
    if (row === 20 || row === 21) return ['rollup', 1];
    if (row === 18 || row === 22) return ['rollup', 2];
    if (row === 3 || row === 4) return ['cooling', 0];
    if (row === 7 || row === 11) return ['cooling', 1];
    return ['cooling', row === 5 || row === 6 || row === 8 ? 2 : 3];
  }
  if (key === '__excel_E19_cooling') return ['cooling', 3];
  if (key === '__fan_circulation_60') return ['fan', 0];
  if (key === '__excel_burner' || key === '__excel_furnace') return ['heating', 0];
  if (cell?.[1] === 'I') {
    const row = Number(cell[2]);
    if (row === 14 || row === 17) return ['services', 0];
    if (row === 18) return ['services', 1];
    return ['mist', row <= 4 ? 0 : row <= 8 || row === 11 ? 1 : row <= 10 ? 2 : 3];
  }
  if (key === 'blocks' || key === 'concrete') return ['construction', 0];
  if (key === 'plastic') return ['cover', 0];
  if (key === 'wall-profile') return ['cover', 1];
  if (key === 'tube') return ['cover', 2];
  if (['columns', 'facade', 'plates', 'clamps', 'arch-pipe', 'supporter', 'headers', 'braces', 'k-brace', 'facade-brace', 'gutter', 'sky-profile', 'sky-pipe'].includes(key)) return ['structure', structureGroup(field.title)];
  // کلیدهای معنایی موتور v38 (با یا بدون پیشوند نمایشی __v38_) در دستهٔ واقعی خودشان قرار می‌گیرند.
  const semantic = key.startsWith('__v38_') ? key.slice('__v38_'.length) : key;
  const V38_CATEGORY: Record<string, [string, number]> = {
    skeletonKg: ['structure', 0], skylightM: ['structure', 8],
    plasticM2: ['cover', 0], polySheet: ['cover', 0], aluProfileM: ['cover', 1], profileM: ['cover', 1], lockinkM: ['cover', 2], tapeRoll: ['cover', 2],
    padM2: ['cooling', 0], coolerM2: ['cooling', 0], padFrameM: ['cooling', 0], padPump: ['cooling', 1], padTank: ['cooling', 1], padPlumbingSet: ['cooling', 2],
    fan14: ['fan', 0], fan10: ['fan', 0], circFan: ['fan', 0],
    rollupM: ['rollup', 2],
    fogNozzle: ['mist', 0], paRoll50: ['mist', 1], fogFittingsSet: ['mist', 1], fogPump20: ['mist', 2], fogPump135: ['mist', 2], fogFilterSet: ['mist', 2], fogTank: ['mist', 2], fogSolenoid: ['mist', 3],
    burner: ['heating', 0], furnace300: ['heating', 0], furnace250: ['heating', 0], furnaceFan: ['heating', 0], chimneyM: ['heating', 0], thermostatSet: ['heating', 0], ductM: ['heating', 0],
    concreteM3: ['construction', 0], cementBag: ['construction', 0], sandKg: ['construction', 0], gravelKg: ['construction', 0], block: ['construction', 0],
    installPct: ['services', 0],
  };
  if (V38_CATEGORY[semantic]) return V38_CATEGORY[semantic];
  return ['other', 0];
}

export function groupedPriceFields(fields: PriceField[]) {
  const unique = fields.filter((field, index) => fields.findIndex(other => other.key === field.key) === index);
  return priceSections.map(section => ({ ...section, groups: section.groups.map((title, index) => ({ title, fields: unique.filter(field => {
    const [sectionId, group] = priceCategory(field);
    return sectionId === section.id && group === index;
  }) })).filter(group => group.fields.length > 0) })).filter(section => section.groups.length > 0);
}
