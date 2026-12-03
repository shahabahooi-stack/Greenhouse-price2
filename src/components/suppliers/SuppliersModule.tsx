import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Award, Building2, CreditCard, MapPin, Pencil, Phone, Plus, Search, Star, Store, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { canManageRecord, type AppRole } from '@/integrations/supabase/roles';
import { usePortalAuth } from '@/components/portal/auth-context';
import { formatCard, landedUnitCost, onlyDigits, paymentTerms, rankQuotes, supplierCategories, todayIso, validateSupplier } from '@/lib/supplier-quotes';
import { QuotePanel, type Quote, type QuoteItem } from './QuotePanel';

type Supplier = Database['public']['Tables']['suppliers']['Row'];
type SupplierForm = Omit<Supplier, 'id' | 'created_at' | 'updated_at' | 'created_by'>;
const fa = (n: number) => new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(n);
const sel = 'h-10 w-full rounded-md border border-input bg-background px-2 text-sm';
const empty: SupplierForm = { name: '', contact_person: '', national_id: '', economic_code: '', mobile: '', phone: '', email: '', website: '', province: '', city: '', address: '', bank_name: '', account_holder: '', card_number: '', sheba: '', payment_terms: 'cash', categories: [], brands: '', rating: 3, is_active: true, notes: '' };
const catTitle = (id: string) => supplierCategories.find(c => c.id === id)?.title ?? id;

function Field({ label, error, children }: { label: string; error?: string | undefined; children: ReactNode }) {
  return <label className="block text-xs font-semibold">{label}<div className="mt-1">{children}</div>{error && <span className="mt-1 block text-destructive">{error}</span>}</label>;
}

export function SuppliersModule({ role }: { role: AppRole }) {
  const auth = usePortalAuth();
  const canCreate = role === 'admin' || role === 'procurement';
  const canEdit = Boolean(auth && canManageRecord(role, 'suppliers', auth.permissions, auth.recordPermissions, 'edit'));
  const canDelete = Boolean(auth && canManageRecord(role, 'suppliers', auth.permissions, auth.recordPermissions, 'delete'));
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [editing, setEditing] = useState<Supplier | 'new' | null>(null);
  const [form, setForm] = useState<SupplierForm>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [panel, setPanel] = useState<QuoteItem | null>(null);
  const today = todayIso();

  const load = useCallback(async () => {
    const [s, qt] = await Promise.all([
      supabase.from('suppliers').select('*').order('name'),
      supabase.from('supplier_quotes').select('*, suppliers(name, mobile, city)').order('created_at', { ascending: false }).limit(1000),
    ]);
    if (s.error || qt.error) setMsg('دریافت اطلاعات ممکن نشد.');
    setSuppliers(s.data ?? []); setQuotes((qt.data as Quote[]) ?? []);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const filtered = suppliers.filter(s => (!cat || s.categories.includes(cat)) && (!q || [s.name, s.contact_person, s.city, s.brands, s.mobile].join(' ').includes(q.trim())));
  const items = useMemo(() => {
    const map = new Map<string, { item: QuoteItem; list: Quote[] }>();
    for (const x of quotes) {
      const k = `${x.item_key}|${x.unit}`;
      if (!map.has(k)) map.set(k, { item: { key: x.item_key, title: x.item_title, unit: x.unit, section: x.section }, list: [] });
      map.get(k)!.list.push(x);
    }
    return [...map.values()].map(v => ({ ...v, ...rankQuotes(v.list, v.item.unit, today) }));
  }, [quotes, today]);

  function open(s: Supplier | 'new') { setEditing(s); setErrors({}); setForm(s === 'new' ? empty : { ...empty, ...s }); }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (editing === 'new' ? !canCreate : !canEdit) return;
    const errs = validateSupplier(form); setErrors(errs); if (Object.keys(errs).length) return;
    const row = { ...form, mobile: onlyDigits(form.mobile), sheba: onlyDigits(form.sheba), card_number: onlyDigits(form.card_number), national_id: onlyDigits(form.national_id), updated_at: new Date().toISOString() };
    const res = editing === 'new' ? await supabase.from('suppliers').insert(row) : await supabase.from('suppliers').update(row).eq('id', (editing as Supplier).id);
    if (res.error) return setErrors({ name: 'ذخیره ممکن نشد: ' + res.error.message });
    setEditing(null); setMsg('مشخصات تأمین‌کننده ذخیره شد.'); void load();
  }
  async function removeSupplier(supplier: Supplier) {
    if (!canDelete || !window.confirm(`تأمین‌کنندهٔ «${supplier.name}» و استعلام‌های مرتبط حذف شوند؟`)) return;
    const { data, error } = await supabase.from('suppliers').delete().eq('id', supplier.id).select('id').maybeSingle();
    if (error || !data) {
      setMsg('حذف تأمین‌کننده انجام نشد؛ دسترسی یا استعلام‌های وابسته را بررسی کنید.');
      return;
    }
    setMsg('تأمین‌کننده و استعلام‌های مرتبط حذف شدند.');
    void load();
  }
  const set = <K extends keyof SupplierForm>(k: K, v: SupplierForm[K]) => setForm(f => ({ ...f, [k]: v }));

  return <section className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="flex items-center gap-2 font-display text-2xl font-bold text-primary"><Store className="size-6" />تأمین‌کنندگان و استعلام قیمت</h1>
        <p className="mt-1 text-sm text-muted-foreground">قیمت‌ها به تومان و به ازای واحد همان قلم متره مقایسه می‌شوند.</p></div>
      {canCreate && <Button onClick={() => open('new')}><Plus className="size-4" />تأمین‌کنندهٔ جدید</Button>}
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[['تأمین‌کنندهٔ فعال', suppliers.filter(s => s.is_active).length], ['اقلام استعلام‌شده', items.length], ['قیمت معتبر', quotes.filter(x => x.valid_until >= today).length], ['انتخاب برای خرید', quotes.filter(x => x.selected_at).length]].map(([l, v]) =>
        <div key={l as string} className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-2xl font-bold tabular-nums text-primary">{fa(v as number)}</p></div>)}
    </div>
    {msg && <p role="status" className="text-sm text-primary">{msg}</p>}

    <Tabs defaultValue="compare" dir="rtl">
      <TabsList><TabsTrigger value="compare">مقایسه و خرید</TabsTrigger><TabsTrigger value="list">فهرست تأمین‌کنندگان</TabsTrigger></TabsList>

      <TabsContent value="compare" className="mt-4 space-y-3">
        {!items.length && <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">هنوز استعلامی ثبت نشده. از «متره و محاسبات ← لیست خرید» کنار هر قلم دکمهٔ «استعلام» را بزنید.</p>}
        {supplierCategories.map(c => {
          const rows = items.filter(i => i.item.section === c.id); if (!rows.length) return null;
          return <div key={c.id} className="overflow-hidden rounded-xl border border-border bg-card">
            <h3 className="border-b border-border bg-secondary px-4 py-2 text-sm font-bold">{c.title}</h3>
            {rows.map(r => <button key={r.item.key + r.item.unit} onClick={() => setPanel(r.item)} className="flex w-full flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 text-right last:border-0 hover:bg-secondary/50">
              <div><p className="font-semibold">{r.item.title}</p><p className="text-xs text-muted-foreground">{fa(r.list.length)} قیمت · واحد: {r.item.unit}{r.list.some(x => x.selected_at) && <span className="mr-2 rounded-full bg-primary px-2 py-0.5 text-primary-foreground">انتخاب شد</span>}</p></div>
              {r.best ? <div className="text-left"><p className="flex items-center gap-1 text-xs text-primary"><Award className="size-3" />{r.best.suppliers?.name}</p><p className="font-bold tabular-nums">{fa(landedUnitCost(r.best))} <span className="text-xs font-normal">تومان/{r.item.unit}</span></p></div>
                : <span className="text-xs font-bold text-destructive">قیمت معتبر ندارد</span>}
            </button>)}
          </div>;
        })}
      </TabsContent>

      <TabsContent value="list" className="mt-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-56 flex-1"><Search className="absolute right-3 top-3 size-4 text-muted-foreground" /><Input className="pr-9" placeholder="جستجوی نام، شهر، برند، موبایل…" value={q} onChange={e => setQ(e.target.value)} /></div>
          <select className={`${sel} w-auto`} value={cat} onChange={e => setCat(e.target.value)}><option value="">همهٔ رسته‌ها</option>{supplierCategories.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map(s => <article key={s.id} className={`rounded-xl border border-border bg-card p-4 shadow-sm ${s.is_active ? '' : 'opacity-60'}`}>
            <div className="flex items-start justify-between gap-2">
              <div><h3 className="font-bold">{s.name}</h3><p className="text-xs text-muted-foreground">{s.contact_person || '—'}</p></div>
              <div className="flex items-center gap-0.5">{[1, 2, 3, 4, 5].map(n => <Star key={n} className={`size-3.5 ${n <= s.rating ? 'fill-primary text-primary' : 'text-muted-foreground/40'}`} />)}</div>
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">
              {s.mobile && <a href={`tel:${s.mobile}`} className="flex items-center gap-2 text-primary"><Phone className="size-3.5" /><span dir="ltr">{s.mobile}</span></a>}
              {(s.city || s.province) && <p className="flex items-center gap-2"><MapPin className="size-3.5" />{[s.province, s.city].filter(Boolean).join('، ')}</p>}
              <p className="flex items-center gap-2"><CreditCard className="size-3.5" />{paymentTerms[s.payment_terms as keyof typeof paymentTerms] ?? s.payment_terms}{s.sheba && ' · شبا ثبت شده'}</p>
              {s.brands && <p className="flex items-center gap-2"><Building2 className="size-3.5" />{s.brands}</p>}
            </div>
            <div className="mt-3 flex flex-wrap gap-1">{s.categories.map(c => <span key={c} className="rounded-full bg-secondary px-2 py-0.5 text-[11px]">{catTitle(c)}</span>)}</div>
            <div className="mt-3 flex items-center justify-between text-xs"><span className="text-muted-foreground">{fa(quotes.filter(x => x.supplier_id === s.id).length)} قیمت ثبت‌شده</span>
              <div className="flex gap-1">
                {canEdit && <Button size="sm" variant="outline" onClick={() => open(s)}><Pencil className="size-3.5" />ویرایش</Button>}
                {canDelete && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void removeSupplier(s)} aria-label={`حذف ${s.name}`}><Trash2 className="size-4" />حذف</Button>}
              </div></div>
          </article>)}
          {!filtered.length && <p className="col-span-full py-8 text-center text-sm text-muted-foreground">تأمین‌کننده‌ای یافت نشد.</p>}
        </div>
      </TabsContent>
    </Tabs>

    <Dialog open={editing !== null} onOpenChange={o => !o && setEditing(null)}>
      <DialogContent dir="rtl" className="max-h-[92vh] max-w-3xl overflow-y-auto text-right">
        <DialogHeader className="text-right"><DialogTitle className="font-display text-primary">{editing === 'new' ? 'ثبت تأمین‌کنندهٔ جدید' : 'ویرایش مشخصات تأمین‌کننده'}</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-5">
          <fieldset className="space-y-3"><legend className="mb-2 text-sm font-bold text-primary">اطلاعات هویتی</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="نام شرکت / فروشگاه *" error={errors['name']}><Input value={form.name} onChange={e => set('name', e.target.value)} /></Field>
              <Field label="نام رابط / مدیر فروش"><Input value={form.contact_person} onChange={e => set('contact_person', e.target.value)} /></Field>
              <Field label="کد ملی / شناسه ملی" error={errors['national_id']}><Input dir="ltr" inputMode="numeric" value={form.national_id} onChange={e => set('national_id', e.target.value)} /></Field>
              <Field label="کد اقتصادی"><Input dir="ltr" inputMode="numeric" value={form.economic_code} onChange={e => set('economic_code', e.target.value)} /></Field>
            </div></fieldset>
          <fieldset className="space-y-3"><legend className="mb-2 text-sm font-bold text-primary">اطلاعات تماس</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="موبایل" error={errors['mobile']}><Input dir="ltr" inputMode="tel" placeholder="09xxxxxxxxx" value={form.mobile} onChange={e => set('mobile', e.target.value)} /></Field>
              <Field label="تلفن ثابت"><Input dir="ltr" inputMode="tel" value={form.phone} onChange={e => set('phone', e.target.value)} /></Field>
              <Field label="ایمیل"><Input dir="ltr" type="email" value={form.email} onChange={e => set('email', e.target.value)} /></Field>
              <Field label="وب‌سایت / صفحه"><Input dir="ltr" value={form.website} onChange={e => set('website', e.target.value)} /></Field>
              <Field label="استان"><Input value={form.province} onChange={e => set('province', e.target.value)} /></Field>
              <Field label="شهر"><Input value={form.city} onChange={e => set('city', e.target.value)} /></Field>
            </div>
            <Field label="نشانی انبار / دفتر"><Textarea rows={2} value={form.address} onChange={e => set('address', e.target.value)} /></Field></fieldset>
          <fieldset className="space-y-3"><legend className="mb-2 text-sm font-bold text-primary">اطلاعات بانکی و تسویه</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="نام بانک"><Input value={form.bank_name} onChange={e => set('bank_name', e.target.value)} /></Field>
              <Field label="نام صاحب حساب"><Input value={form.account_holder} onChange={e => set('account_holder', e.target.value)} /></Field>
              <Field label="شماره کارت" error={errors['card_number']}><Input dir="ltr" inputMode="numeric" value={formatCard(form.card_number)} onChange={e => set('card_number', onlyDigits(e.target.value).slice(0, 16))} /></Field>
              <Field label="شماره شبا (بدون IR)" error={errors['sheba']}><div className="flex" dir="ltr"><span className="flex items-center rounded-l-md border border-r-0 border-input bg-secondary px-2 text-sm">IR</span><Input className="rounded-l-none" inputMode="numeric" value={form.sheba} onChange={e => set('sheba', onlyDigits(e.target.value).slice(0, 24))} /></div></Field>
              <Field label="شیوهٔ تسویهٔ معمول"><select className={sel} value={form.payment_terms} onChange={e => set('payment_terms', e.target.value)}>{Object.entries(paymentTerms).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            </div></fieldset>
          <fieldset><legend className="mb-2 text-sm font-bold text-primary">رسته‌های کاری (اقلام قابل تأمین)</legend>
            <div className="flex flex-wrap gap-2">{supplierCategories.map(c => { const on = form.categories.includes(c.id);
              return <button type="button" key={c.id} onClick={() => set('categories', on ? form.categories.filter(x => x !== c.id) : [...form.categories, c.id])} className={`rounded-full border px-3 py-1.5 text-xs ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background'}`}>{c.title}</button>; })}</div></fieldset>
          <fieldset className="space-y-3"><legend className="mb-2 text-sm font-bold text-primary">اعتبار و یادداشت</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="برندها / کارخانه‌های عرضه‌شده"><Input value={form.brands} onChange={e => set('brands', e.target.value)} placeholder="ساوه، سپنتا…" /></Field>
              <Field label="امتیاز همکاری"><div className="flex h-10 items-center gap-1">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} onClick={() => set('rating', n)} aria-label={`${n} ستاره`}><Star className={`size-6 ${n <= form.rating ? 'fill-primary text-primary' : 'text-muted-foreground/40'}`} /></button>)}</div></Field>
            </div>
            <Field label="یادداشت کارپرداز"><Textarea rows={2} value={form.notes} onChange={e => set('notes', e.target.value)} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={e => set('is_active', e.target.checked)} />فعال (در استعلام‌ها نمایش داده شود)</label></fieldset>
          <Button type="submit" className="w-full" disabled={editing === 'new' ? !canCreate : !canEdit}>ذخیرهٔ مشخصات</Button>
        </form>
      </DialogContent>
    </Dialog>
    <QuotePanel item={panel} role={role} open={panel !== null} onOpenChange={o => !o && setPanel(null)} onChanged={load} />
  </section>;
}
