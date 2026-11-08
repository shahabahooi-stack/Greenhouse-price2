import { defineTool, ToolError } from '@lovable.dev/mcp-js';
import { dimensions } from './validate-dimensions';
import { dimensionSchema } from '../../dimension-validation';
import { greenhouseSegments, totalLength, hasCorridor, corridorWidth, corridorDoubleWindow } from '../../greenhouse-layout';

export default defineTool({
  name: 'describe_greenhouse_layout', title: 'Describe greenhouse layout',
  description: 'Calculate footprint and main/corridor segment dimensions from supplied inputs, without reading browser prices or producing an engineering BOM.',
  inputSchema: dimensions,
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: input => {
    const checked = dimensionSchema.safeParse(input);
    if (!checked.success) throw new ToolError(checked.error.issues.map(issue => issue.message).join('\n'));
    const p = { ...checked.data, reverseCorridor: checked.data.reverseCorridor ?? false, ...(checked.data.corridorWidth === undefined ? { corridorWidth: 5 } : { corridorWidth: checked.data.corridorWidth }) };
    const width = p.spans * p.width;
    const length = totalLength(p);
    return {
      content: [{ type: 'text', text: `عرض کل ${width} متر؛ طول کل ${length} متر؛ مساحت ${width * length} متر مربع. فقط هندسه؛ متره و قیمت نهایی نیست.` }],
      structuredContent: {
        widthMetres: width, lengthMetres: length, squareMetres: width * length,
        segments: greenhouseSegments(p).map(s => ({ startMetres: s.start, lengthMetres: s.length })),
        corridor: hasCorridor(p) ? { lengthMetres: width, widthMetres: corridorWidth(p), roofWindow: corridorDoubleWindow(p.length) ? 'butterfly' : 'one-sided', metrageComplete: false } : null,
      },
    };
  },
});