import { useEffect, useState } from 'react';
import { ChevronDown, Search, Clock3, AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { groupedPriceFields } from '@/lib/price-catalogue';
import { isPriceValue, priceInputValue, storedPriceValue } from '@/lib/price-presentation';
import type { PriceField } from '@/lib/metal-material';
import { priceFreshness, formatPriceTime, STALE_PRICE_DAYS, type PriceTimestamps } from '@/lib/price-freshness';

export function MaterialPrices({ fields, prices, updatedAt, onConfirm, onChange }: { fields: PriceField[]; prices: Record<string, number>; updatedAt: PriceTimestamps; onConfirm: (key: string) => void; onChange: (key: string, value: number | undefined) => void }) {
  const [search, setSearch] = useState('');
  const [now, setNow] = useState<number>();
  useEffect(() => { setNow(Date.now()); const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, [updatedAt]);
  const fa = (n: number) => new Intl.NumberFormat('fa-IR').format(n);
  const sections = groupedPriceFields(fields.filter(field => field.title.includes(search.trim())));
  const staleCount = now === undefined ? 0 : fields.filter(field => isPriceValue(field.key) && prices[field.key] !== undefined && priceFreshness(updatedAt[field.key], now) === 'stale').length;
  return <div className="space-y-6">
    {staleCount > 0 && <p role="alert" className="flex items-center gap-2 border-r-4 border-destructive bg-card p-3 text-sm text-destructive"><AlertTriangle className="size-4 shrink-0" />{fa(staleCount)} نرخ بیش از {fa(STALE_PRICE_DAYS)} روز به‌روزرسانی نشده است.</p>}
    <div className="relative"><Search className="pointer-events-none absolute right-3 top-3 size-4 text-muted-foreground" /><Input aria-label="جستجوی مصالح" placeholder="جستجوی مصالح" value={search} onChange={event => setSearch(event.target.value)} className="pr-9" /></div>
    {sections.map(section => <section key={section.id} aria-label={section.title} className="border-t border-border pt-5">
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="font-display text-lg font-bold text-primary">{section.title}</h2><span className="text-xs text-muted-foreground">{fa(section.groups.reduce((sum, group) => sum + group.fields.length, 0))} قلم</span></div>
      {section.groups.map(group => <details key={group.title} open className="group border-b border-border">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-secondary/50 px-3 py-3 text-sm font-semibold"><span>{group.title} <span className="mr-2 text-xs font-normal text-muted-foreground">{fa(group.fields.length)} قلم</span></span><ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" /></summary>
        <div className="divide-y divide-border">{group.fields.map(field => <label key={field.key} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
          <span className="min-w-0 text-sm font-medium">{field.title}<span className="mt-1 block text-xs font-normal text-muted-foreground">{isPriceValue(field.key) ? `هزار تومان / ${field.unit}` : field.unit}</span>
            {isPriceValue(field.key) && prices[field.key] !== undefined && now !== undefined && <span className={`mt-2 flex items-start gap-1 text-xs font-normal leading-6 ${priceFreshness(updatedAt[field.key], now) !== 'fresh' ? 'text-destructive' : 'text-muted-foreground'}`}><Clock3 className="mt-1 size-3 shrink-0" /><span>{priceFreshness(updatedAt[field.key], now) === 'unknown' ? 'زمان به‌روزرسانی نامشخص؛ نیازمند تأیید نرخ' : `آخرین به‌روزرسانی: ${formatPriceTime(updatedAt[field.key] ?? 0)}`}{priceFreshness(updatedAt[field.key], now) === 'stale' && <span className="block font-semibold">قیمت قدیمی؛ نیازمند بازبینی</span>}</span></span>}
          </span>
          <span className="flex max-w-full items-center gap-1">
          <Input aria-label={`${isPriceValue(field.key) ? 'قیمت' : 'مقدار'} ${field.title}`} type="number" step="any" min={0} value={prices[field.key] === undefined ? '' : priceInputValue(field.key, prices[field.key] ?? 0)} placeholder="ثبت نشده" onChange={event => onChange(field.key, event.target.value === '' ? undefined : storedPriceValue(field.key, Math.max(0, Number(event.target.value))))} className="w-32 max-w-full text-left" />
          {isPriceValue(field.key) && <span className="text-sm font-semibold text-muted-foreground" aria-hidden="true">000</span>}
          {isPriceValue(field.key) && prices[field.key] !== undefined && <Button type="button" variant="ghost" size="icon" title="تأیید نرخ فعلی بدون تغییر مبلغ" aria-label={`تأیید نرخ فعلی ${field.title}`} onClick={event => { event.preventDefault(); onConfirm(field.key); }}><RefreshCw className="size-4" /></Button>}
          </span>
        </label>)}</div>
      </details>)}
    </section>)}
    {!sections.length && <p className="py-8 text-center text-muted-foreground">مصالحی با این نام پیدا نشد.</p>}
  </div>;
}