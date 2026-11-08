import { defineTool } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { dimensionSchema } from '../../dimension-validation';

export const dimensions = {
  spans: z.number().int().min(1).describe('Number of greenhouse spans.'),
  length: z.number().min(5).describe('Main greenhouse length in metres, excluding corridor.'),
  width: z.number().positive().describe('Width of one span in metres.'),
  columnHeight: z.number().min(2.5).max(5).describe('Height under gutter in metres.'),
  skylight: z.boolean().describe('Whether the main greenhouse has roof windows.'),
  skylightSpans: z.number().optional().describe('Number of spans with roof windows; required when skylight is true.'),
  reverseCorridor: z.boolean().optional().describe('Enable reverse corridor for main lengths above 40 metres.'),
  corridorWidth: z.number().optional().describe('Corridor width in metres, default 5 when enabled.'),
};

export default defineTool({
  name: 'validate_dimensions', title: 'Validate greenhouse dimensions',
  description: 'Check supplied greenhouse dimensions using the same validation as the calculator; does not read saved projects or prices.',
  inputSchema: dimensions,
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: input => {
    const result = dimensionSchema.safeParse(input);
    return { content: [{ type: 'text', text: result.success ? 'ابعاد معتبر هستند؛ این نتیجه تأیید مهندسی یا مجوز صدور نیست.' : result.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('\n') }], isError: !result.success };
  },
});