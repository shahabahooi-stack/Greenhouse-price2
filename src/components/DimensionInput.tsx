import { useEffect, useId, useState } from 'react';
import { parseDimension } from '@/lib/numeric-input';
import { validateDimensionDraft } from '@/lib/dimension-validation';

export function DimensionInput({ value, onChange, min, integer = false, max, exclusiveMin = false, onValidityChange, error, label }: { value: number; onChange: (value: number) => void; min: number; integer?: boolean; max?: number; exclusiveMin?: boolean; onValidityChange?: (error: string | undefined) => void; error?: string | undefined; label?: string }) {
  const [draft, setDraft] = useState(String(value));
  const [draftError, setDraftError] = useState<string>();
  const id = useId();
  useEffect(() => { setDraft(String(value)); }, [value]);
  const message = draftError ?? error;
  return <><input type="text" aria-label={label} inputMode={integer ? 'numeric' : 'decimal'} dir="ltr" value={draft} aria-invalid={Boolean(message)} aria-describedby={message ? id : undefined}
    onChange={e => { const text = e.target.value; setDraft(text); const issue = validateDimensionDraft(text, min, integer, max, exclusiveMin); setDraftError(issue); onValidityChange?.(issue); if (!issue) { const next = parseDimension(text, min); if (next !== undefined) onChange(next); } }}
    onBlur={() => { if (!validateDimensionDraft(draft, min, integer, max, exclusiveMin)) { const next = parseDimension(draft, min); if (next !== undefined) setDraft(String(next)); } }}
    className={`h-11 w-full rounded-md border bg-card px-3 text-center text-base font-semibold tabular-nums outline-none transition-colors focus:ring-2 ${message ? 'border-destructive focus:ring-destructive/20' : 'border-input focus:border-primary focus:ring-ring/20'}`} />{message && <span id={id} role="alert" className="block text-xs leading-6 text-destructive">{message}</span>}</>;
}