import { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { groupedPriceFields } from '@/lib/price-catalogue';
import { isPriceValue, priceInputValue, storedPriceValue } from '@/lib/price-presentation';
import type { PriceField } from '@/lib/metal-material';

export function MaterialPrices({ fields, prices, onChange }: { fields: PriceField[]; prices: Record<string, number>; onChange: (key: string, value: number | undefined) => void }) {
  const [search, setSearch] = useState('');
  const fa = (n: number) => new Intl.NumberFormat('fa-IR').format(n);
  const sections = groupedPriceFields(fields.filter(field => field.title.includes(search.trim())));
  return <div className="space-y-6">
    <div className="relative"><Search className="pointer-events-none absolute right-3 top-3 size-4 text-muted-foreground" /><Input aria-label="جستجوی مصالح" placeholder="جستجوی مصالح" value={search} onChange={event => setSearch(event.target.value)} className="pr-9" /></div>
    {sections.map(section => <section key={section.id} aria-label={section.title} className="border-t border-border pt-5">
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="font-display text-lg font-bold text-primary">{section.title}</h2><span className="text-xs text-muted-foreground">{fa(section.groups.reduce((sum, group) => sum + group.fields.length, 0))} قلم</span></div>
      {section.groups.map(group => <details key={group.title} open className="group border-b border-border">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-secondary/50 px-3 py-3 text-sm font-semibold"><span>{group.title} <span className="mr-2 text-xs font-normal text-muted-foreground">{fa(group.fields.length)} قلم</span></span><ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" /></summary>
        <div className="divide-y divide-border">{group.fields.map(field => <label key={field.key} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
          <span className="min-w-0 text-sm font-medium">{field.title}<span className="mt-1 block text-xs font-normal text-muted-foreground">{isPriceValue(field.key) ? `هزار تومان / ${field.unit}` : field.unit}</span></span>
          <Input aria-label={`${isPriceValue(field.key) ? 'قیمت' : 'مقدار'} ${field.title}`} type="number" step="any" min={0} value={prices[field.key] === undefined ? '' : priceInputValue(field.key, prices[field.key] ?? 0)} placeholder="ثبت نشده" onChange={event => onChange(field.key, event.target.value === '' ? undefined : storedPriceValue(field.key, Math.max(0, Number(event.target.value))))} className="w-40 max-w-full text-left" />
        </label>)}</div>
      </details>)}
    </section>)}
    {!sections.length && <p className="py-8 text-center text-muted-foreground">مصالحی با این نام پیدا نشد.</p>}
  </div>;
}