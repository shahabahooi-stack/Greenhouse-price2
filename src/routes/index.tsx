import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { GreenhouseDrawings } from "@/components/GreenhouseDrawings";
import { SitePlan } from "@/components/SitePlan";
import { Proforma } from "@/components/Proforma";
import { PurchaseList } from '@/components/PurchaseList';
import { calculateQuote, emptyQuote, defaultSelection, defaultClimate, workbookPrices, extraPrices, type Selection } from "@/lib/workbook-metrage";
import { QuoteControls } from "@/components/QuoteControls";
import { AiReview } from "@/components/AiReview";
import { metalLabels, type MetalType } from "@/lib/metal-material";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DimensionInput as Num } from "@/components/DimensionInput";
import { corridorAvailable, corridorDoubleWindow, corridorWidth, DEFAULT_CORRIDOR_WIDTH, hasCorridor, totalLength } from "@/lib/greenhouse-layout";
import { area, type Inputs, type SpanWidth } from "@/lib/metrage";
import { toThousandToman } from '@/lib/price-presentation';
import { MaterialPrices } from '@/components/MaterialPrices';
import { sheetDensityKey, defaultSheetDensity, sheetRateKey } from '@/lib/sheet-connectors';
import companyLogo from '@/assets/proforma/company-logo.png.asset.json';
import { Calculator, Ruler, MapPinned, Tags, FileText, Layers, PanelsTopLeft, ClipboardCheck } from 'lucide-react';
import { dimensionErrors, type DimensionKey } from '@/lib/dimension-validation';
import { quotePriceFields } from '@/lib/quote-price-fields';
import { PRICE_TIMESTAMPS_KEY, priceTimestampsSchema, recordPriceUpdate, type PriceTimestamps } from '@/lib/price-freshness';
import { isPriceValue } from '@/lib/price-presentation';
import { useWebMCP } from 'use-webmcp-tool';
import { runWebMCPTool } from '@/lib/webmcp-telemetry';

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "کیان کشت یاران توس | متره‌یار گلخانه" },
      { name: "description", content: "سامانه متره، قیمت‌گذاری و پیش‌فاکتور گلخانه شرکت کیان کشت یاران توس." },
      { property: "og:title", content: "کیان کشت یاران توس | متره‌یار گلخانه" },
      { property: "og:description", content: "سامانه متره و پیش‌فاکتور گلخانه شرکت کیان کشت یاران توس" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const fa = (n: number, d = 0) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: d }).format(n);
type Prices = Record<string, number> & { __profit: number; __labor: number };
const KEY = "metrage-prices-v1";

function Index() {
  const [p, setP] = useState<Inputs>({ spans: 3, width: 9, length: 30, columnHeight: 4, structure: "spanish", covering: true, plasticTube: true, skylight: false, skylightSpans: 1, skylightButterfly: true, reverseCorridor: false, corridorWidth: DEFAULT_CORRIDOR_WIDTH });
  const [prices, setPrices] = useState<Prices>({ __profit: 15, __labor: 0, [sheetDensityKey]: defaultSheetDensity } as Prices);
  const [priceUpdatedAt, setPriceUpdatedAt] = useState<PriceTimestamps>({});
  const [selected, setSelected] = useState<Selection>(defaultSelection);
  const [climate, setClimate] = useState(defaultClimate);
  const [metalType, setMetalType] = useState<MetalType>('factory');
  const [tab, setTab] = useState<"calc" | "design" | "site" | "prices" | "purchase" | "invoice">("calc");
  useEffect(() => {
    try { const s = localStorage.getItem(KEY); if (s) setPrices({ [sheetDensityKey]: defaultSheetDensity, ...JSON.parse(s) }); } catch { /* ignore */ }
    try { const s = localStorage.getItem(PRICE_TIMESTAMPS_KEY); if (s) { const parsed = priceTimestampsSchema.safeParse(JSON.parse(s)); if (parsed.success) setPriceUpdatedAt(parsed.data); } } catch { /* Legacy prices retain unknown dates. */ }
    // Shared cloud copy wins over the local cache so every device sees the same rates.
    supabase.from('shared_prices').select('prices, timestamps').eq('id', 'company').maybeSingle().then(({ data }) => {
      if (!data) return;
      const cloud = data.prices as Record<string, number>;
      if (Object.keys(cloud).length) { setPrices({ __profit: 15, __labor: 0, [sheetDensityKey]: defaultSheetDensity, ...cloud } as Prices); localStorage.setItem(KEY, JSON.stringify(cloud)); }
      else { const local = localStorage.getItem(KEY); if (local) void supabase.from('shared_prices').update({ prices: JSON.parse(local), timestamps: JSON.parse(localStorage.getItem(PRICE_TIMESTAMPS_KEY) ?? '{}'), updated_at: new Date().toISOString() }).eq('id', 'company'); }
      const parsed = priceTimestampsSchema.safeParse(data.timestamps); if (parsed.success && Object.keys(parsed.data).length) setPriceUpdatedAt(parsed.data);
    });
  }, []);
  const pushTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pushCloud = (patch: { prices?: Prices; timestamps?: PriceTimestamps }) => {
    if (patch.prices) pending.current.prices = patch.prices;
    if (patch.timestamps) pending.current.timestamps = patch.timestamps;
    clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(() => { const body = { ...pending.current, updated_at: new Date().toISOString() }; pending.current = {}; void supabase.from('shared_prices').update(body).eq('id', 'company'); }, 600);
  };
  const pending = useRef<{ prices?: Prices; timestamps?: PriceTimestamps }>({});
  const savePrices = (np: Prices) => { setPrices(np); localStorage.setItem(KEY, JSON.stringify(np)); pushCloud({ prices: np }); };
  const stampPrice = (key: string, value: number | undefined) => setPriceUpdatedAt(previous => { const next = recordPriceUpdate(previous, key, value, Date.now()); localStorage.setItem(PRICE_TIMESTAMPS_KEY, JSON.stringify(next)); pushCloud({ timestamps: next }); return next; });

  const [draftErrors, setDraftErrors] = useState<Partial<Record<DimensionKey, string>>>({});
  const errors = { ...dimensionErrors(p), ...Object.fromEntries(Object.entries(draftErrors).filter(([key, value]) => value && (key !== 'skylightSpans' || p.skylight) && (key !== 'corridorWidth' || hasCorridor(p)))) };
  const invalidDimensions = Object.keys(errors).length > 0;
  const validity = (key: DimensionKey) => (error: string | undefined) => setDraftErrors(old => { if (old[key] === error) return old; const next = { ...old }; if (error) next[key] = error; else delete next[key]; return next; });
  const quote = useMemo(() => invalidDimensions ? emptyQuote(['ابعاد نامعتبر هستند؛ ابتدا ورودی‌های مشخص‌شده را اصلاح کنید.'], metalType) : calculateQuote(p, selected, climate, prices, prices.__profit || 0, metalType), [p, selected, climate, prices, metalType, invalidDimensions]);
  const m2 = area(p);
  const total = quote.total;
  const missing = quote.missing.length;
  const priceFields = quotePriceFields(quote, [...workbookPrices, ...extraPrices]);
  const set = <K extends keyof Inputs>(k: K, v: Inputs[K]) => setP((o) => ({ ...o, [k]: v, ...(k === 'length' && typeof v === 'number' && !corridorAvailable(v) ? { reverseCorridor: false } : {}) }));

  useWebMCP({
    name: 'read_current_quote',
    description: 'Read the quote groups, totals and unresolved warnings currently visible on the calculation screen; amounts are thousand toman, not an issuance approval.',
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    enabled: tab === 'calc',
    execute: () => runWebMCPTool('read_current_quote', () => {
      if (invalidDimensions) throw new Error('ابعاد نامعتبر هستند؛ محاسبه متوقف است.');
      return [`${p.spans} دهانه × ${p.width} متر؛ طول کل ${totalLength(p)} متر؛ مساحت ${quote.squareMetres} متر مربع`,
        `مبلغ کل ${toThousandToman(quote.total)} هزار تومان؛ قیمت ثبت‌نشده: ${quote.missing.length}`,
        ...quote.groups.map(g => `${g.id}: ${g.title} — ${toThousandToman(g.amount)} هزار تومان`),
        ...quote.issues.map(issue => `هشدار: ${issue}`), 'این نتیجه مجوز صدور یا تأیید نهایی مهندسی نیست.'].join('\n');
    }),
  });

  return (
    <div dir="rtl" className={`min-h-screen bg-background font-body text-foreground ${tab === "invoice" ? "invoice-active" : tab === 'purchase' ? 'purchase-active' : ""}`}>
      <header className="border-t-4 border-t-primary border-b border-border bg-card shadow-soft print:hidden">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex min-w-0 items-center gap-5 py-4 sm:gap-7">
            <img src={companyLogo.url} alt="لوگوی کیان کشت یاران توس" width={370} height={181} className="h-16 w-32 shrink-0 object-contain sm:h-20 sm:w-40" />
            <div className="min-w-0 border-r border-border pr-5 sm:pr-7">
              <h1 className="font-display text-lg font-extrabold text-primary sm:text-2xl">متره‌یار گلخانه</h1>
            </div>
          </div>
          <nav aria-label="بخش‌های سامانه" className="grid grid-cols-3 gap-1 border-t border-border py-2 sm:flex sm:flex-wrap sm:gap-2">
            {(["calc", "design", "site", "prices", "invoice", "purchase"] as const).map((t) => (
              <Button key={t} variant={tab === t ? "default" : "ghost"} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)} className="h-16 min-w-0 flex-col gap-1 rounded-md px-1 text-xs transition-colors sm:h-11 sm:flex-row sm:gap-2 sm:px-5 sm:text-sm">
                {t === 'calc' ? <Calculator className="size-4 shrink-0" /> : t === 'design' ? <Ruler className="size-4 shrink-0" /> : t === 'site' ? <MapPinned className="size-4 shrink-0" /> : t === 'prices' ? <Tags className="size-4 shrink-0" /> : t === 'purchase' ? <ClipboardCheck className="size-4 shrink-0" /> : <FileText className="size-4 shrink-0" />}
                <span className="whitespace-normal text-center leading-5">{t === "calc" ? "محاسبه" : t === "design" ? "طراحی" : t === "site" ? "زمین" : t === "invoice" ? "صدور پیش‌فاکتور" : t === 'purchase' ? 'لیست خرید' : "قیمت"}</span>
              </Button>
            ))}
          </nav>
        </div>
      </header>

      {tab === 'purchase' ? <main>{invalidDimensions ? <p role="alert" className="mx-auto max-w-6xl p-6 text-destructive">ابتدا ابعاد نامعتبر را در تب محاسبه اصلاح کنید.</p> : <PurchaseList p={p} quote={quote} />}</main> : tab === "invoice" ? <main className="invoice-main mx-auto max-w-6xl px-4 py-6">{invalidDimensions ? <p role="alert" className="border-r-4 border-destructive bg-card p-5 text-destructive">صدور پیش‌فاکتور متوقف است؛ ابعاد نامعتبر را در تب محاسبه اصلاح کنید.</p> : <Proforma p={p} quote={quote} />}</main> : tab !== "prices" ? (
        <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[340px_1fr]">
          <aside className="min-w-0 space-y-6 lg:self-start print:hidden">
            <div className="space-y-4 border-b border-border pb-6">
            <h2 className="flex items-center gap-2 border-b border-border pb-3 font-display text-lg font-bold text-primary"><Layers className="size-5" />سازه و متریال</h2>
            {tab === 'calc' && <div className="space-y-2"><h3 className="text-sm font-semibold">نوع لوله و پروفیل</h3><div className="grid grid-cols-2 gap-2">{(['factory', 'plated'] as const).map(type => <Button key={type} variant={metalType === type ? 'default' : 'outline'} className="h-11 rounded-md" aria-pressed={metalType === type} onClick={() => setMetalType(type)}>{metalLabels[type]}</Button>)}</div><p className="text-xs text-muted-foreground">واحد لوله و پروفیل: {metalType === 'factory' ? 'متر طول' : 'کیلوگرم'}</p></div>}
            <Field label="نوع سازه">
              <Seg value={p.structure} onChange={(v) => set("structure", v)} options={[["spanish", "اسپانیایی"], ["iranian", "ایرانی"]]} />
            </Field>
            </div>
            <div className="space-y-4 border-b border-border pb-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary"><Ruler className="size-5" />ابعاد و مشخصات</h2>
            <Field label="عرض هر دهانه">
              <Seg value={String(p.width)} onChange={(v) => set("width", Number(v) as SpanWidth)} options={[["8", "۸ متر"], ["9", "۹ متر"], ["9.6", "۹٫۶ متر"]]} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="تعداد دهانه"><Num label="تعداد دهانه" value={p.spans} min={1} integer error={errors.spans} onValidityChange={validity('spans')} onChange={(v) => set("spans", v)} /></Field>
              <Field label="طول (متر)"><Num label="طول (متر)" value={p.length} min={5} error={errors.length} onValidityChange={validity('length')} onChange={(v) => set("length", v)} /></Field>
            </div>
            {corridorAvailable(p.length) && <div className="space-y-3 border-y border-border py-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><Checkbox checked={hasCorridor(p)} onCheckedChange={value => set('reverseCorridor', value === true)} />وجود کوریدور معکوس</label>
              {hasCorridor(p) && <><Field label="عرض کوریدور (متر)"><Num label="عرض کوریدور (متر)" value={corridorWidth(p)} min={0} exclusiveMin error={errors.corridorWidth} onValidityChange={validity('corridorWidth')} onChange={value => set('corridorWidth', value)} /></Field>
                <p className="text-sm">دو سازهٔ {fa(p.length / 2, 2)} متری، هرکدام {fa(p.spans)} دهانه · طول کل با کوریدور: {fa(totalLength(p), 2)} متر</p>
                <p className="text-sm" data-testid="corridor-specs">کوریدور تک‌دهانه: {fa(p.spans * p.width, 2)} × {fa(corridorWidth(p), 2)} متر · پنجره سقفی {corridorDoubleWindow(p.length) ? 'دوطرفه' : 'یک‌طرفه'}</p>
              </>}
            </div>}
            <Field label="ارتفاع زیر ناودان">
              <select value={p.columnHeight} onChange={(e) => set("columnHeight", Number(e.target.value))} className="h-11 w-full rounded-md border border-input bg-card px-3 font-semibold outline-none focus:border-primary focus:ring-2 focus:ring-ring/20">
                {[2.5, 3, 3.5, 4, 4.5, 5].map((h) => <option key={h} value={h}>{fa(h, 1)} متر</option>)}
              </select>
            </Field>
            </div>
            <div className="space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary"><PanelsTopLeft className="size-5" />پنجره و پوشش</h2>
            {tab !== "calc" && <Toggle label="پوشش و دیوار پیرامونی" checked={p.covering} onChange={(v) => set("covering", v)} />}
            {tab !== "calc" && p.covering && <Toggle label="سفت‌کردن پلاستیک با لوله" checked={p.plasticTube} onChange={(v) => set("plasticTube", v)} />}
            <Toggle label="پنجره سقفی" checked={p.skylight} onChange={(v) => set("skylight", v)} />
            {p.skylight && (
              <div className="space-y-3 border-r-2 border-primary pr-4">
                <Field label="تعداد دهانه دارای پنجره"><Num label="تعداد دهانه دارای پنجره" value={p.skylightSpans} min={1} integer max={p.spans} error={errors.skylightSpans} onValidityChange={validity('skylightSpans')} onChange={(v) => set("skylightSpans", v)} /></Field>
                <Field label="نوع"><Seg value={p.skylightButterfly ? "b" : "s"} onChange={(v) => set("skylightButterfly", v === "b")} options={[["b", "دوطرفه"], ["s", "یک‌طرفه"]]} /></Field>
              </div>
            )}
            </div>
            {tab === "calc" && <QuoteControls selected={selected} onSelect={setSelected} climate={climate} onClimate={setClimate} profit={prices.__profit || 0} onProfit={v => savePrices({ ...prices, __profit: v })} />}
          </aside>

          {tab === "site" ? <section><SitePlan p={p} /></section> : tab === "design" ? <section className="min-w-0"><GreenhouseDrawings p={p} /></section> : <section className="space-y-5">
            {invalidDimensions ? <div role="alert" className="border-r-4 border-destructive bg-card p-4 text-sm font-semibold text-destructive">محاسبه قیمت متوقف است؛ ابعاد مشخص‌شده را اصلاح کنید.</div> : <AiReview p={p} prices={prices} quote={quote} />}
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="مساحت" value={`${fa(m2)} م²`} />
              <Stat label="ابعاد کل" value={`${fa(p.spans * p.width, 1)} × ${fa(totalLength(p), 2)} متر`} />
              <Stat label="قیمت هر متر مربع" value={total ? `${fa(toThousandToman(total / m2), 3)} هزار تومان` : "—"} />
            </div>
            <div className="rounded-2xl bg-primary p-6 text-primary-foreground shadow-elegant">
              <p className="text-sm opacity-80">مبلغ کل پیش‌فاکتور (با {fa(prices.__profit || 0)}٪ سود)</p>
              <p className="mt-1 font-display text-4xl font-extrabold">{invalidDimensions ? '—' : fa(toThousandToman(total), 3)} <span className="text-lg">هزار تومان</span></p>
              {missing > 0 && (
                <button onClick={() => setTab("prices")} className="mt-3 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                  قیمت {fa(missing)} قلم ثبت نشده — ثبت قیمت
                </button>
              )}
            </div>
            {quote.issues.length > 0 && <div className="border-y border-border py-3 text-sm text-destructive"><h3 className="font-bold">موارد نیازمند تأیید قبل از صدور</h3><ul className="mt-2 list-inside list-disc space-y-1">{quote.issues.map(issue => <li key={issue}>{issue}</li>)}</ul></div>}
            {quote.groups.length === 0 && <p className="py-8 text-center text-muted-foreground">هیچ قلمی برای پیش‌فاکتور انتخاب نشده است.</p>}
            {quote.groups.some(group => group.materials.some(material => /^__sheet_[236]mm$/.test(material.priceKey))) && <section aria-label="وزن ورق اتصالات" className="space-y-3 border-y border-border py-4"><h3 className="font-bold">ورق خام اتصالات پروژه</h3><p className="text-xs text-muted-foreground">چگالی محاسباتی: {fa(prices[sheetDensityKey] ?? defaultSheetDensity)} کیلو/متر مکعب · قبل از پانچ، بدون پرت برش</p><div className="grid gap-3 sm:grid-cols-3">{([2, 3, 6] as const).map(thickness => <Stat key={thickness} label={`ورق ${fa(thickness)} میل`} value={`${fa(quote.groups.flatMap(group => group.materials).filter(material => material.priceKey === sheetRateKey(thickness)).reduce((sum, material) => sum + material.qty, 0), 3)} کیلو`} />)}</div></section>}
            {quote.groups.map(g => <div key={g.id} data-testid={`bom-${g.id}`} className="overflow-hidden rounded-lg border border-border bg-card shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary px-5 py-3"><h3 className="font-display font-bold">{g.title}</h3><span className="text-sm">{fa(toThousandToman(g.amount), 3)} هزار تومان · {fa(toThousandToman(g.rate), 3)} هزار تومان / م²</span></div>
              <ul className="divide-y divide-border">{g.materials.map(m => <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"><div className="min-w-0"><p className="font-semibold">{m.title}</p><details className="text-xs text-muted-foreground"><summary className="cursor-pointer">مرجع محاسبه</summary><p dir="auto">{m.source}</p></details></div><div className="text-left"><p className="font-bold tabular-nums">{fa(m.qty, 2)} <span className="text-xs font-normal">{m.unit}</span></p><p className="text-xs text-muted-foreground">{prices[m.priceKey] === undefined ? "بدون قیمت" : `${fa(toThousandToman(m.amount), 3)} هزار تومان`}</p></div></li>)}</ul>
              <div className="flex flex-wrap justify-between gap-2 border-t border-border px-5 py-2 text-xs text-muted-foreground"><span>مصالح: {fa(toThousandToman(g.base), 3)} هزار تومان</span><span>سود {fa(prices.__profit || 0, 1)}٪: {fa(toThousandToman(g.amount - g.base), 3)} هزار تومان</span></div>
            </div>)}

          </section>}
        </main>
      ) : (
        <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
          <p className="text-sm text-muted-foreground">واحد قیمت‌ها: هزار تومان</p>
          <h2 className="font-display text-xl font-bold">قیمت‌گذاری مصالح</h2>
          <p className="text-sm text-muted-foreground">سازه {p.structure === 'iranian' ? 'ایرانی' : 'اسپانیایی'}</p>
          <div className="flex flex-wrap gap-2">{(['factory', 'plated'] as const).map(type => <Button key={type} variant={metalType === type ? 'default' : 'outline'} aria-pressed={metalType === type} onClick={() => setMetalType(type)}>{metalLabels[type]}</Button>)}</div>
          {invalidDimensions ? <p role="alert" className="py-8 text-center text-destructive">ابتدا ابعاد نامعتبر را در تب محاسبه اصلاح کنید.</p> : priceFields.length === 0 ? <p className="py-8 text-center text-muted-foreground">هیچ قلمی برای پیش‌فاکتور انتخاب نشده است.</p> : <MaterialPrices fields={priceFields} prices={prices} updatedAt={priceUpdatedAt} onConfirm={key => { const value = prices[key]; if (value !== undefined) stampPrice(key, value); }} onChange={(key, value) => { const next = { ...prices }; if (value === undefined) delete next[key]; else next[key] = value; savePrices(next); if (isPriceValue(key)) stampPrice(key, value); }} />}
        </main>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0 space-y-2"><span className="text-sm font-semibold text-foreground">{label}</span>{children}</label>;
}
function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="flex gap-1 rounded-md border border-border bg-secondary/50 p-1">
      {options.map(([v, l]) => (
        <Button type="button" key={v} variant={value === v ? 'default' : 'ghost'} aria-pressed={value === v} onClick={() => onChange(v)} className="h-9 min-w-0 flex-1 rounded-md px-2 text-sm font-semibold">{l}</Button>
      ))}
    </div>
  );
}
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <Button type="button" role="switch" aria-checked={checked} variant="outline" onClick={() => onChange(!checked)} className="h-12 w-full justify-between rounded-md px-3 text-sm font-semibold">
      {label}
      <span className={`relative h-5 w-9 rounded-full transition ${checked ? "bg-primary" : "bg-muted"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-card transition-all ${checked ? "left-0.5" : "left-[18px]"}`} />
      </span>
    </Button>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-border bg-card p-4 shadow-soft"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-display text-xl font-bold">{value}</p></div>;
}
