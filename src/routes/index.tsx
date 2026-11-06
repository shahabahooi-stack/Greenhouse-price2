import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { GreenhouseDrawings } from "@/components/GreenhouseDrawings";
import { SitePlan } from "@/components/SitePlan";
import { Proforma } from "@/components/Proforma";
import { proformaItems } from "@/lib/proforma";
import { Button } from "@/components/ui/button";
import { area, computeBOM, type Inputs, type SpanWidth } from "@/lib/metrage";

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
  const [p, setP] = useState<Inputs>({ spans: 3, width: 9, length: 30, columnHeight: 4, structure: "spanish", covering: true, plasticTube: true, skylight: false, skylightSpans: 1, skylightButterfly: true });
  const [prices, setPrices] = useState<Prices>({ __profit: 15, __labor: 0 } as Prices);
  const [tab, setTab] = useState<"calc" | "design" | "site" | "prices" | "invoice">("calc");
  useEffect(() => {
    try { const s = localStorage.getItem(KEY); if (s) setPrices(JSON.parse(s)); } catch { /* ignore */ }
  }, []);
  const savePrices = (np: Prices) => { setPrices(np); localStorage.setItem(KEY, JSON.stringify(np)); };

  const items = useMemo(() => computeBOM(p), [p]);
  const allItems = useMemo(() => computeBOM({ ...p, covering: true, plasticTube: true, skylight: true, skylightSpans: 1 }), [p]);
  const m2 = area(p);
  const materials = items.reduce((s, i) => s + i.qty * (prices[i.id] || 0), 0);
  const labor = m2 * (prices.__labor || 0);
  const total = (materials + labor) * (1 + (prices.__profit || 0) / 100);
  const missing = items.filter((i) => !prices[i.id]).length;
  const groups = [...new Set(items.map((i) => i.group))];
  const set = <K extends keyof Inputs>(k: K, v: Inputs[K]) => setP((o) => ({ ...o, [k]: v }));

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

      {tab === "invoice" ? <main className="invoice-main mx-auto max-w-6xl px-4 py-6"><Proforma p={p} prices={prices} structureTotal={total} missing={missing} /></main> : tab !== "prices" ? (
        <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[340px_1fr]">
          <aside className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft lg:sticky lg:top-4 lg:self-start print:hidden">
            <h2 className="font-display text-lg font-bold">ابعاد و مشخصات</h2>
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
            <Field label="ارتفاع زیر ناودان">
              <select value={p.columnHeight} onChange={(e) => set("columnHeight", Number(e.target.value))} className="w-full rounded-lg border border-input bg-background px-3 py-2">
                {[2.5, 3, 3.5, 4, 4.5, 5].map((h) => <option key={h} value={h}>{fa(h, 1)} متر</option>)}
              </select>
            </Field>
            <Toggle label="پوشش و دیوار پیرامونی" checked={p.covering} onChange={(v) => set("covering", v)} />
            {p.covering && <Toggle label="سفت‌کردن پلاستیک با لوله" checked={p.plasticTube} onChange={(v) => set("plasticTube", v)} />}
            <Toggle label="پنجره سقفی" checked={p.skylight} onChange={(v) => set("skylight", v)} />
            {p.skylight && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="تعداد دهانه دارای پنجره"><Num value={p.skylightSpans} min={1} onChange={(v) => set("skylightSpans", Math.min(v, p.spans))} /></Field>
                <Field label="نوع"><Seg value={p.skylightButterfly ? "b" : "s"} onChange={(v) => set("skylightButterfly", v === "b")} options={[["b", "دوطرفه"], ["s", "یک‌طرفه"]]} /></Field>
              </div>
            )}
          </aside>

          {tab === "site" ? <section><SitePlan p={p} /></section> : tab === "design" ? <section><GreenhouseDrawings p={p} /></section> : <section className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="مساحت" value={`${fa(m2)} م²`} />
              <Stat label="ابعاد کل" value={`${fa(p.spans * p.width, 1)} × ${fa(p.length)} متر`} />
              <Stat label="قیمت هر متر مربع" value={total ? `${fa(total / m2)} ت` : "—"} />
            </div>
            <div className="rounded-2xl bg-primary p-6 text-primary-foreground shadow-elegant">
              <p className="text-sm opacity-80">مبلغ کل پیش‌فاکتور (با {fa(prices.__profit || 0)}٪ سود)</p>
              <p className="mt-1 font-display text-4xl font-extrabold">{fa(total)} <span className="text-lg">تومان</span></p>
              {missing > 0 && (
                <button onClick={() => setTab("prices")} className="mt-3 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                  قیمت {fa(missing)} قلم ثبت نشده — ثبت قیمت
                </button>
              )}
            </div>
            {groups.map((g) => (
              <div key={g} className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
                <h3 className="border-b border-border bg-secondary px-5 py-2.5 font-display font-bold text-secondary-foreground">{g}</h3>
                <ul className="divide-y divide-border">
                  {items.filter((i) => i.group === g).map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{i.title}</p>
                        <p className="text-xs text-muted-foreground">{i.detail}</p>
                      </div>
                      <div className="text-left">
                        <p className="font-display font-bold tabular-nums">{fa(i.qty, 1)} <span className="text-xs font-normal text-muted-foreground">{i.unit}</span></p>
                        <p className="text-xs text-muted-foreground">{prices[i.id] ? `${fa(i.qty * (prices[i.id] ?? 0))} ت` : "بدون قیمت"}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <button onClick={() => window.print()} className="w-full rounded-xl border border-primary py-3 font-semibold text-primary print:hidden">چاپ پیش‌فاکتور</button>
          </section>}
        </main>
      ) : (
        <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
          <p className="text-sm text-muted-foreground">قیمت واحد هر قلم را به تومان وارد کنید. ذخیره خودکار است.</p>
          <h2 className="font-display text-lg font-bold">قیمت هر متر مربع پیش‌فاکتور شرکت</h2>
          <div className="divide-y divide-border rounded-lg border border-border bg-card">
            {proformaItems.map(i => <label key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"><span className="text-sm font-semibold">{i.title} (تومان / م²)</span><input aria-label={`قیمت هر متر مربع ${i.title}`} type="number" min={0} value={prices[`__invoice_${i.id}`] ?? ""} placeholder={i.id === "structure" ? "از محاسبه مصالح" : "ثبت نشده"} onChange={e => { const next = { ...prices }; if (e.target.value === "") delete next[`__invoice_${i.id}`]; else next[`__invoice_${i.id}`] = Math.max(0, Number(e.target.value)); savePrices(next); }} className="w-40 rounded-lg border border-input bg-background px-3 py-2 text-left" /></label>)}
          </div>
          <h2 className="font-display text-lg font-bold">قیمت مصالح و نصب</h2>
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-card p-5">
            <Field label="درصد سود"><Num value={prices.__profit || 0} min={0} onChange={(v) => savePrices({ ...prices, __profit: v })} /></Field>
            <Field label="دستمزد نصب هر م² (تومان)"><Num value={prices.__labor || 0} min={0} onChange={(v) => savePrices({ ...prices, __labor: v })} /></Field>
          </div>
          <div className="divide-y divide-border rounded-2xl border border-border bg-card">
            {allItems.map((i) => (
              <label key={i.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span><span className="font-semibold">{i.title}</span> <span className="text-xs text-muted-foreground">(هر {i.unit})</span></span>
                <input type="number" min={0} value={prices[i.id] || ""} placeholder="۰" onChange={(e) => savePrices({ ...prices, [i.id]: Number(e.target.value) })} className="w-40 rounded-lg border border-input bg-background px-3 py-2 text-left" />
              </label>
            ))}
          </div>
        </main>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-sm font-medium text-muted-foreground">{label}</span>{children}</label>;
}
function Num({ value, onChange, min }: { value: number; onChange: (v: number) => void; min: number }) {
  return <input type="number" min={min} value={value} onChange={(e) => onChange(Math.max(min, Number(e.target.value) || min))} className="w-full rounded-lg border border-input bg-background px-3 py-2" />;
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
