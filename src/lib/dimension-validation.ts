import { z } from 'zod';
import type { Inputs } from './metrage';
import { normalizeNumber } from './numeric-input';
import { DEFAULT_CORRIDOR_WIDTH } from './greenhouse-layout';

export type DimensionKey = 'spans' | 'length' | 'width' | 'columnHeight' | 'skylightSpans' | 'corridorWidth';
export const dimensionSchema = z.object({
  spans: z.number().finite().int('تعداد دهانه باید عدد صحیح باشد.').min(1, 'حداقل یک دهانه لازم است.'),
  length: z.number().finite().min(5, 'طول گلخانه باید حداقل ۵ متر باشد.'),
  width: z.number().finite().positive('عرض دهانه باید بیشتر از صفر باشد.'),
  columnHeight: z.number().finite().min(2.5, 'ارتفاع زیر ناودان باید حداقل ۲٫۵ متر باشد.').max(5, 'ارتفاع زیر ناودان باید حداکثر ۵ متر باشد.'),
  skylight: z.boolean(),
  skylightSpans: z.number().optional(),
  reverseCorridor: z.boolean().optional(),
  corridorWidth: z.number().optional(),
}).superRefine((p, ctx) => {
  if (p.skylight && (!Number.isSafeInteger(p.skylightSpans) || (p.skylightSpans ?? 0) < 1 || (p.skylightSpans ?? 0) > p.spans)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['skylightSpans'], message: 'تعداد دهانه پنجره باید عدد صحیح و بین ۱ تا تعداد کل دهانه‌ها باشد.' });
  }
  if (p.reverseCorridor && p.length > 40 && (!Number.isFinite(p.corridorWidth ?? DEFAULT_CORRIDOR_WIDTH) || (p.corridorWidth ?? DEFAULT_CORRIDOR_WIDTH) <= 0)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['corridorWidth'], message: 'عرض کوریدور باید بیشتر از صفر باشد.' });
  }
  if (!Number.isSafeInteger(p.spans) || !Number.isFinite(p.spans * p.width * (p.length + (p.reverseCorridor && p.length > 40 ? p.corridorWidth ?? DEFAULT_CORRIDOR_WIDTH : 0)))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['spans'], message: 'ابعاد واردشده قابل محاسبه نیستند.' });
  }
});

export function dimensionErrors(p: Inputs): Partial<Record<DimensionKey, string>> {
  const result = dimensionSchema.safeParse(p);
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map(issue => [issue.path[0], issue.message]));
}

export function validateDimensionDraft(draft: string, min: number, integer = false, max?: number, exclusiveMin = false) {
  const normalized = normalizeNumber(draft).trim();
  if (!normalized) return 'این مقدار را وارد کنید.';
  if (!/^-?\d+(\.\d*)?$/.test(normalized) || !Number.isFinite(Number(normalized))) return 'یک عدد معتبر وارد کنید.';
  const value = Number(normalized);
  if (integer && !Number.isSafeInteger(value)) return 'تعداد باید عدد صحیح باشد.';
  if (exclusiveMin ? value <= min : value < min) return `مقدار باید ${exclusiveMin ? 'بیشتر از' : 'حداقل'} ${new Intl.NumberFormat('fa-IR').format(min)} باشد.`;
  if (max !== undefined && value > max) return `مقدار نباید بیشتر از ${new Intl.NumberFormat('fa-IR').format(max)} باشد.`;
  return undefined;
}