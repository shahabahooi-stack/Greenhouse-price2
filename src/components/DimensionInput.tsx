import { useEffect, useState } from 'react';
import { parseDimension } from '@/lib/numeric-input';

export function DimensionInput({ value, onChange, min }: { value: number; onChange: (value: number) => void; min: number }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => { setDraft(String(value)); }, [value]);
  return <input type="text" inputMode="decimal" dir="ltr" value={draft}
    onChange={e => { setDraft(e.target.value); const next = parseDimension(e.target.value, min); if (next !== undefined) onChange(next); }}
    onBlur={() => { const next = parseDimension(draft, min); if (next === undefined) setDraft(String(value)); else { onChange(next); setDraft(String(next)); } }}
    className="w-full rounded-lg border border-input bg-background px-3 py-2" />;
}