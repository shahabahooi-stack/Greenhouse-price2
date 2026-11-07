import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { GreenhouseDrawings } from "@/components/GreenhouseDrawings";
import { SitePlan } from "@/components/SitePlan";
import { Proforma } from "@/components/Proforma";
import { calculateQuote, defaultSelection, defaultClimate, workbookPrices, extraPrices, type Selection } from "@/lib/workbook-metrage";
import { QuoteControls } from "@/components/QuoteControls";
import { AiReview } from "@/components/AiReview";
import { metalLabels, metalRateKey, platedTwoMmKey, platedTwoMmField, selectedPriceFields, type MetalType } from "@/lib/metal-material";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DimensionInput as Num } from "@/components/DimensionInput";
import { corridorAvailable, corridorDoubleWindow, corridorWidth, DEFAULT_CORRIDOR_WIDTH, hasCorridor, totalLength } from "@/lib/greenhouse-layout";
import { area, computeBOM, type Inputs, type SpanWidth } from "@/lib/metrage";
import { iranianPriceFields, isPriceValue, priceInputValue, storedPriceValue, toThousandToman } from '@/lib/price-presentation';

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "متره‌یار گلخانه | برآورد متره و قیمت" },
      { name: "description", content: "ابعاد گلخانه را وارد کنید و ریزمتره مصالح و قیمت به‌روز را بگیرید." },
      { property: "og:title", content: "متره‌یار گلخانه" },
      { property: "og:description", content: "ریزمتره و پیش‌فاکتور گلخانه گوتیک چنددهانه" },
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
  const [prices, setPrices] = useState<Prices>({ __profit: 15, __labor: 0 } as Prices);
  const [selected, setSelected] = useState<Selection>(defaultSelection);
  const [climate, setClimate] = useState(defaultClimate);
  const [metalType, setMetalType] = useState<MetalType>('factory');
  const [tab, setTab] = useState<"calc" | "design" | "site" | "prices" | "invoice">("calc");
  useEffect(() => {
    try { const s = localStorage.getItem(KEY); if (s) setPrices(JSON.parse(s)); } catch { /* ignore */ }
  }, []);
  const savePrices = (np: Prices) => { setPrices(np); localStorage.setItem(KEY, JSON.stringify(np)); };

  const quote = useMemo(() => calculateQuote(p, selected, climate, prices, prices.__profit || 0, metalType), [p, selected, climate, prices, metalType]);
  const allItems = useMemo(() => computeBOM({ ...p, covering: true, plasticTube: true, skylight: true, skylightSpans: 1 }), [p]);
  const m2 = area(p);
  const total = quote.total;
  const missing = quote.missing.length;
  const priceFields = selectedPriceFields([...workbookPrices, ...extraPrices], quote.metalFields, metalType);
  for (const m of quote.groups.flatMap(g => g.materials)) {
    if (!priceFields.some(field => field.key === m.priceKey)) priceFields.push({ key: m.priceKey, title: m.title, unit: m.unit });
  }
  const initialPriceFields = iranianPriceFields(p.structure, allItems.map(i => i.unit === 'متر'
    ? { key: metalRateKey(i.id, i.title, metalType), title: `${i.title} — ${metalLabels[metalType]}`, unit: metalType === 'factory' ? 'متر' : 'کیلو' }
    : { key: i.id, title: i.title, unit: i.unit }).map(i => i.key === platedTwoMmKey ? platedTwoMmField : i).filter(i => !priceFields.some(f => f.key === i.key)).filter((i, index, fields) => fields.findIndex(f => f.key === i.key) === index));
  const set = <K extends keyof Inputs>(k: K, v: Inputs[K]) => setP((o) => ({ ...o, [k]: v, ...(k === 'length' && typeof v === 'number' && !corridorAvailable(v) ? { reverseCorridor: false } : {}) }));

  return (
    <div dir="rtl" className={`min-h-screen bg-background font-body text-foreground ${tab === "invoice" ? "invoice-active" : ""}`}>
      <header className="border-b border-border bg-card/70 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-primary">متره‌یار گلخانه</h1>
            <p className="text-sm text-muted-foreground">ریزمتره و پیش‌فاکتور گلخانه گوتیک چنددهانه</p>
          </div>
          <nav className="flex max-w-full flex-wrap gap-1 rounded-lg bg-secondary p-1 text-sm">
            {(["calc", "design", "site", "prices", "invoice"] as const).map((t) => (
              <Button key={t} variant={tab === t ? "default" : "ghost"} size="sm" onClick={() => setTab(t)}>
                {t === "calc" ? "محاسبه" : t === "design" ? "طراحی" : t === "site" ? "زمین" : t === "invoice" ? "صدور پیش‌فاکتور" : "قیمت"}
              </Button>
            ))}
          </nav>
        </div>
      </header>

      {tab === "invoice" ? <main className="invoice-main mx-auto max-w-6xl px-4 py-6"><Proforma p={p} quote={quote} /></main> : tab !== "prices" ? (
        <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[340px_1fr]">
          <aside className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft lg:sticky lg:top-4 lg:self-start print:hidden">
            <h2 className="font-display text-lg font-bold">ابعاد و مشخصات</h2>
            {tab === 'calc' && <div className="space-y-2 border-b border-border pb-4"><h3 className="text-sm font-semibold">نوع لوله و پروفیل</h3><div className="grid grid-cols-2 gap-2">{(['factory', 'plated'] as const).map(type => <Button key={type} variant={metalType === type ? 'default' : 'outline'} aria-pressed={metalType === type} onClick={() => setMetalType(type)}>{metalLabels[type]}</Button>)}</div><p className="text-xs text-muted-foreground">واحد لوله و پروفیل: {metalType === 'factory' ? 'متر طول' : 'کیلوگرم'}</p></div>}
            <Field label="نوع سازه">
              <Seg value={p.structure} onChange={(v) => set("structure", v)} options={[["spanish", "اسپانیایی"], ["iranian", "ایرانی"]]} />
            </Field>
            <Field label="عرض هر دهانه">
              <Seg value={String(p.width)} onChange={(v) => set("width", Number(v) as SpanWidth)} options={[["8", "۸ متر"], ["9", "۹ متر"], ["9.6", "۹٫۶ متر"]]} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="تعداد دهانه"><Num value={p.spans} min={1} onChange={(v) => set("spans", v)} /></Field>
              <Field label="طول (متر)"><Num value={p.length} min={5} onChange={(v) => set("length", v)} /></Field>
            </div>
            {corridorAvailable(p.length) && <div className="space-y-3 border-y border-border py-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><Checkbox checked={hasCorridor(p)} onCheckedChange={value => set('reverseCorridor', value === true)} />وجود کوریدور معکوس</label>
              {hasCorridor(p) && <><Field label="عرض کوریدور (متر)"><Num value={corridorWidth(p)} min={0} onChange={value => set('corridorWidth', value)} /></Field>
                <p className="text-sm">دو سازهٔ {fa(p.length / 2, 2)} متری، هرکدام {fa(p.spans)} دهانه · طول کل با کوریدور: {fa(totalLength(p), 2)} متر</p>
                <p className="text-sm" data-testid="corridor-specs">کوریدور تک‌دهانه: {fa(p.spans * p.width, 2)} × {fa(corridorWidth(p), 2)} متر · پنجره سقفی {corridorDoubleWindow(p.length) ? 'دوطرفه' : 'یک‌طرفه'}</p>
              </>}
            </div>}
            <Field label="ارتفاع زیر ناودان">
              <select value={p.columnHeight} onChange={(e) => set("columnHeight", Number(e.target.value))} className="w-full rounded-lg border border-input bg-background px-3 py-2">
                {[2.5, 3, 3.5, 4, 4.5, 5].map((h) => <option key={h} value={h}>{fa(h, 1)} متر</option>)}
              </select>
            </Field>
            {tab !== "calc" && <Toggle label="پوشش و دیوار پیرامونی" checked={p.covering} onChange={(v) => set("covering", v)} />}
            {tab !== "calc" && p.covering && <Toggle label="سفت‌کردن پلاستیک با لوله" checked={p.plasticTube} onChange={(v) => set("plasticTube", v)} />}
            <Toggle label="پنجره سقفی" checked={p.skylight} onChange={(v) => set("skylight", v)} />
            {p.skylight && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="تعداد دهانه دارای پنجره"><Num value={p.skylightSpans} min={1} onChange={(v) => set("skylightSpans", Math.min(v, p.spans))} /></Field>
                <Field label="نوع"><Seg value={p.skylightButterfly ? "b" : "s"} onChange={(v) => set("skylightButterfly", v === "b")} options={[["b", "دوطرفه"], ["s", "یک‌طرفه"]]} /></Field>
              </div>
            )}
            {tab === "calc" && <QuoteControls selected={selected} onSelect={setSelected} climate={climate} onClimate={setClimate} profit={prices.__profit || 0} onProfit={v => savePrices({ ...prices, __profit: v })} />}
          </aside>

          {tab === "site" ? <section><SitePlan p={p} /></section> : tab === "design" ? <section><GreenhouseDrawings p={p} /></section> : <section className="space-y-5">
            <AiReview p={p} prices={prices} quote={quote} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="مساحت" value={`${fa(m2)} م²`} />
              <Stat label="ابعاد کل" value={`${fa(p.spans * p.width, 1)} × ${fa(totalLength(p), 2)} متر`} />
              <Stat label="قیمت هر متر مربع" value={total ? `${fa(toThousandToman(total / m2), 3)} هزار تومان` : "—"} />
            </div>
            <div className="rounded-2xl bg-primary p-6 text-primary-foreground shadow-elegant">
              <p className="text-sm opacity-80">مبلغ کل پیش‌فاکتور (با {fa(prices.__profit || 0)}٪ سود)</p>
              <p className="mt-1 font-display text-4xl font-extrabold">{fa(toThousandToman(total), 3)} <span className="text-lg">هزار تومان</span></p>
              {missing > 0 && (
                <button onClick={() => setTab("prices")} className="mt-3 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                  قیمت {fa(missing)} قلم ثبت نشده — ثبت قیمت
                </button>
              )}
            </div>
            {quote.issues.length > 0 && <div className="border-y border-border py-3 text-sm text-destructive"><h3 className="font-bold">موارد نیازمند تأیید قبل از صدور</h3><ul className="mt-2 list-inside list-disc space-y-1">{quote.issues.map(issue => <li key={issue}>{issue}</li>)}</ul></div>}
            {quote.groups.length === 0 && <p className="py-8 text-center text-muted-foreground">هیچ قلمی برای پیش‌فاکتور انتخاب نشده است.</p>}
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
          <h2 className="font-display text-lg font-bold">قیمت مصالح اکسل (هزار تومان)</h2>
          <div className="flex flex-wrap gap-2">{(['factory', 'plated'] as const).map(type => <Button key={type} variant={metalType === type ? 'default' : 'outline'} aria-pressed={metalType === type} onClick={() => setMetalType(type)}>{metalLabels[type]}</Button>)}</div>
          <div className="divide-y divide-border rounded-lg border border-border bg-card">{priceFields.map(field => <label key={field.key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"><span className="text-sm font-semibold">{field.title} <span className="text-muted-foreground">({isPriceValue(field.key) ? `هزار تومان / ${field.unit}` : field.unit})</span></span><input aria-label={`${isPriceValue(field.key) ? 'قیمت' : 'مقدار'} ${field.title}`} type="number" step="any" min={0} value={prices[field.key] === undefined ? "" : priceInputValue(field.key, prices[field.key] ?? 0)} placeholder="ثبت نشده" onChange={e => { const next = { ...prices }; if (e.target.value === "") delete next[field.key]; else next[field.key] = storedPriceValue(field.key, Math.max(0, Number(e.target.value))); savePrices(next); }} className="w-40 max-w-full rounded-md border border-input bg-background px-3 py-2 text-left" /></label>)}</div>
          {p.structure === 'iranian' && <><h2 className="font-display text-lg font-bold">قیمت مصالح متره اولیه سازه ایرانی (هزار تومان)</h2>
          <div className="divide-y divide-border rounded-2xl border border-border bg-card">
            {initialPriceFields.map((i) => (
              <label key={i.key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span><span className="font-semibold">{i.title}</span> <span className="text-xs text-muted-foreground">(هزار تومان / {i.unit})</span></span>
                <input aria-label={`قیمت ${i.title}`} type="number" step="any" min={0} value={prices[i.key] === undefined ? "" : priceInputValue(i.key, prices[i.key] ?? 0)} placeholder="ثبت نشده" onChange={(e) => { const next = { ...prices }; if (e.target.value === '') delete next[i.key]; else next[i.key] = storedPriceValue(i.key, Math.max(0, Number(e.target.value))); savePrices(next); }} className="w-40 max-w-full rounded-lg border border-input bg-background px-3 py-2 text-left" />
              </label>
            ))}
          </div></>}
        </main>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-sm font-medium text-muted-foreground">{label}</span>{children}</label>;
}
function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="flex rounded-lg bg-secondary p-1">
      {options.map(([v, l]) => (
        <button type="button" key={v} onClick={() => onChange(v)} className={`flex-1 rounded-md px-2 py-1.5 text-sm font-semibold transition ${value === v ? "bg-card text-primary shadow" : "text-muted-foreground"}`}>{l}</button>
      ))}
    </div>
  );
}
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm font-medium">
      {label}
      <span className={`relative h-5 w-9 rounded-full transition ${checked ? "bg-primary" : "bg-muted"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-card transition-all ${checked ? "left-0.5" : "left-[18px]"}`} />
      </span>
    </button>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-border bg-card p-4 shadow-soft"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-display text-xl font-bold">{value}</p></div>;
}
