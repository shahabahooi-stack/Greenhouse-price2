import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Award, CalendarClock, CheckCircle2, Pencil, Phone, Trash2, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { canManageRecord, type AppRole } from '@/integrations/supabase/roles';
import { usePortalAuth } from '@/components/portal/auth-context';
import { formatPersianDate } from '@/lib/erp-operations';
import { addDaysIso, daysLeft, landedUnitCost, onlyDigits, paymentTerms, rankQuotes, supplierCategories, todayIso } from '@/lib/supplier-quotes';

type Supplier = Database['public']['Tables']['suppliers']['Row'];
export type Quote = Database['public']['Tables']['supplier_quotes']['Row'] & { suppliers?: Pick<Supplier, 'name' | 'mobile' | 'city'> | null };
export interface QuoteItem { key: string; title: string; unit: string; section: string; qty?: number }

const fa = (n: number) => new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(n);
const sel = 'h-10 w-full rounded-md border border-input bg-background px-2 text-sm';
const validityPresets = [1, 3, 7, 15, 30];

function moneyInput(v: string) { const d = onlyDigits(v); return d ? Number(d).toLocaleString('fa-IR') : ''; }

export function QuotePanel({ item, role, open, onOpenChange, onChanged }: {
  item: QuoteItem | null; role: AppRole; open: boolean; onOpenChange: (o: boolean) => void; onChanged?: () => void;
}) {
  const auth = usePortalAuth();
  const canQuote = ['admin', 'procurement', 'engineering', 'sales'].includes(role);
  const canEditRecords = Boolean(auth && canManageRecord(role, 'suppliers', auth.permissions, auth.recordPermissions, 'edit'));
  const canDeleteRecords = Boolean(auth && canManageRecord(role, 'suppliers', auth.permissions, auth.recordPermissions, 'delete'));
  const canSelect = (role === 'admin' || role === 'procurement') && canEditRecords;
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const blank = { supplier_id: '', price: '', ship: '', vat: false, terms: 'cash', days: 3, brand: '', notes: '' };
  const [f, setF] = useState(blank);
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null);
  const today = todayIso();

  const load = useCallback(async () => {
    if (!item) return;
    const [s, q] = await Promise.all([
      supabase.from('suppliers').select('*').eq('is_active', true).order('name'),
      supabase.from('supplier_quotes').select('*, suppliers(name, mobile, city)').eq('item_key', item.key).order('created_at', { ascending: false }),
    ]);
    if (s.error || q.error) setError('دریافت اطلاعات ممکن نشد؛ اتصال را بررسی کنید.');
    setSuppliers(s.data ?? []); setQuotes((q.data as Quote[]) ?? []);
  }, [item]);
  useEffect(() => { if (open) { setError(''); setF(blank); setEditingQuote(null); void load(); } }, [open, load]); // eslint-disable-line react-hooks/exhaustive-deps

  const related = useMemo(() => suppliers.filter(s => showAll || s.categories.includes(item?.section ?? '')), [suppliers, showAll, item]);
  const { sorted, best, usable } = useMemo(() => rankQuotes(quotes, item?.unit ?? '', today), [quotes, item, today]);
  const sectionTitle = supplierCategories.find(c => c.id === item?.section)?.title ?? 'سایر اقلام';

  async function submit(e: FormEvent) {
    e.preventDefault(); if (!item) return;
    if (editingQuote ? !canEditRecords : !canQuote) return;
    const price = Number(onlyDigits(f.price)); const ship = Number(onlyDigits(f.ship) || 0);
    if (!f.supplier_id) return setError('تأمین‌کننده را انتخاب کنید.');
    if (!price) return setError(`قیمت هر ${item.unit} را به تومان وارد کنید.`);
    setBusy(true); setError('');
    const quoteValues = {
      supplier_id: f.supplier_id, item_key: item.key, item_title: item.title, section: item.section, unit: item.unit,
      unit_price_toman: price, shipping_per_unit_toman: ship, includes_vat: f.vat, payment_terms: f.terms,
      valid_until: addDaysIso(today, f.days), brand: f.brand.trim(), notes: f.notes.trim(),
    };
    const { error: err } = editingQuote
      ? await supabase.from('supplier_quotes').update(quoteValues).eq('id', editingQuote.id)
      : await supabase.from('supplier_quotes').insert({ ...quoteValues, quote_date: today });
    setBusy(false);
    if (err) return setError('ثبت قیمت ممکن نشد: ' + err.message);
    setF(blank); setEditingQuote(null); await load(); onChanged?.();
  }
  async function choose(q: Quote) {
    if (!canSelect) return;
    const { data: u } = await supabase.auth.getUser();
    const on = !q.selected_at;
    const { error: err } = await supabase.from('supplier_quotes').update({ selected_at: on ? new Date().toISOString() : null, selected_by: on ? u.user?.id ?? null : null }).eq('id', q.id);
    if (err) setError('ثبت انتخاب خرید ممکن نشد.'); else { await load(); onChanged?.(); }
  }
  async function remove(q: Quote) {
    if (!canDeleteRecords) return;
    const { error: err } = await supabase.from('supplier_quotes').delete().eq('id', q.id);
    if (err) setError('حذف ممکن نشد.'); else { await load(); onChanged?.(); }
  }

  function edit(q: Quote) {
    if (!canEditRecords) return;
    setEditingQuote(q);
    setF({
      supplier_id: q.supplier_id,
      price: moneyInput(String(q.unit_price_toman)),
      ship: moneyInput(String(q.shipping_per_unit_toman)),
      vat: q.includes_vat,
      terms: q.payment_terms,
      days: Math.max(1, Math.min(365, daysLeft(q.valid_until, today) + 1)),
      brand: q.brand,
      notes: q.notes,
    });
  }

  if (!item) return null;
  const previewLanded = Number(onlyDigits(f.price) || 0) + Number(onlyDigits(f.ship) || 0);
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent dir="rtl" className="max-h-[92vh] max-w-3xl overflow-y-auto text-right">
      <DialogHeader className="text-right">
        <DialogTitle className="font-display text-lg text-primary">استعلام قیمت · {item.title}</DialogTitle>
        <DialogDescription className="flex flex-wrap gap-2 pt-1 text-xs">
          <span className="rounded-full bg-secondary px-2 py-1">رسته: {sectionTitle}</span>
          <span className="rounded-full bg-primary/10 px-2 py-1 font-bold text-primary">واحد مقایسه: هر {item.unit}</span>
          {item.qty != null && <span className="rounded-full bg-secondary px-2 py-1">مقدار متره: {fa(item.qty)} {item.unit}</span>}
        </DialogDescription>
      </DialogHeader>

      {best && <div className="rounded-xl border-2 border-primary bg-primary/5 p-4">
        <p className="flex items-center gap-2 text-sm font-bold text-primary"><Award className="size-5" />کمترین قیمت معتبر</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-lg font-bold">{best.suppliers?.name}</p><p className="text-xs text-muted-foreground">{best.suppliers?.city} · {paymentTerms[best.payment_terms as keyof typeof paymentTerms] ?? best.payment_terms}</p></div>
          <div className="text-left"><p className="text-2xl font-bold tabular-nums text-primary">{fa(landedUnitCost(best))} <span className="text-sm font-normal">تومان / {item.unit}</span></p>
            {item.qty != null && <p className="text-xs text-muted-foreground">برآورد کل: {fa(Math.round(landedUnitCost(best) * item.qty))} تومان</p>}</div>
        </div>
      </div>}

      <div className="space-y-2">
        <h4 className="text-sm font-bold">قیمت‌های اعلام‌شده ({fa(quotes.length)})</h4>
        {!sorted.length && <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">هنوز قیمتی برای این قلم ثبت نشده است.</p>}
        {sorted.map(q => {
          const ok = usable(q); const left = daysLeft(q.valid_until, today);
          return <div key={q.id} className={`rounded-lg border p-3 text-sm ${q.id === best?.id ? 'border-primary bg-primary/5' : 'border-border'} ${ok ? '' : 'opacity-60'}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-bold">{q.suppliers?.name ?? '—'} {q.brand && <span className="font-normal text-muted-foreground">· برند {q.brand}</span>}</p>
                <p className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {q.suppliers?.mobile && <a href={`tel:${q.suppliers.mobile}`} className="flex items-center gap-1 text-primary"><Phone className="size-3" />{q.suppliers.mobile}</a>}
                  <span className="flex items-center gap-1"><CalendarClock className="size-3" />استعلام {formatPersianDate(q.quote_date)}</span>
                  <span className={left < 0 ? 'font-bold text-destructive' : left <= 1 ? 'font-bold text-accent-foreground' : ''}>{left < 0 ? 'منقضی شده' : left === 0 ? 'امروز منقضی می‌شود' : `${fa(left)} روز اعتبار`}</span>
                  {q.unit !== item.unit && <span className="font-bold text-destructive">واحد متفاوت ({q.unit}) — قابل مقایسه نیست</span>}
                </p>
              </div>
              <div className="text-left">
                <p className="text-base font-bold tabular-nums">{fa(landedUnitCost(q))} <span className="text-xs font-normal">تومان/{q.unit}</span></p>
                <p className="text-xs text-muted-foreground">کالا {fa(Number(q.unit_price_toman))} + <Truck className="inline size-3" /> {fa(Number(q.shipping_per_unit_toman))} · {q.includes_vat ? 'با ارزش افزوده' : 'بدون ارزش افزوده'}</p>
              </div>
            </div>
            {q.notes && <p className="mt-2 text-xs text-muted-foreground">{q.notes}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {q.selected_at && <span className="flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground"><CheckCircle2 className="size-3" />انتخاب‌شده برای خرید</span>}
              {canSelect && ok && <Button size="sm" variant={q.selected_at ? 'outline' : 'default'} onClick={() => choose(q)}>{q.selected_at ? 'لغو انتخاب' : 'انتخاب برای خرید'}</Button>}
              {canEditRecords && <Button size="sm" variant="outline" onClick={() => edit(q)}><Pencil className="size-4" />ویرایش</Button>}
              {canDeleteRecords && <Button size="sm" variant="ghost" onClick={() => remove(q)}><Trash2 className="size-4" /></Button>}
            </div>
          </div>;
        })}
      </div>

      {(canQuote || (editingQuote && canEditRecords)) && <form onSubmit={submit} className="space-y-3 rounded-xl border border-border bg-secondary/40 p-4">
        <h4 className="text-sm font-bold">{editingQuote ? 'ویرایش قیمت' : 'ثبت قیمت جدید'}</h4>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">{related.length ? `${fa(related.length)} تأمین‌کنندهٔ مرتبط با «${sectionTitle}»` : 'تأمین‌کننده‌ای با این رسته ثبت نشده است.'}</span>
          <label className="flex items-center gap-1"><input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} />نمایش همه</label>
        </div>
        <select className={sel} value={f.supplier_id} onChange={e => setF({ ...f, supplier_id: e.target.value })} aria-label="تأمین‌کننده">
          <option value="">انتخاب تأمین‌کننده…</option>
          {related.map(s => <option key={s.id} value={s.id}>{s.name}{s.city ? ` — ${s.city}` : ''}</option>)}
        </select>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">قیمت هر {item.unit} (تومان)<Input inputMode="numeric" dir="ltr" className="mt-1 text-left" value={f.price} onChange={e => setF({ ...f, price: moneyInput(e.target.value) })} /></label>
          <label className="text-xs font-semibold">کرایه حمل به ازای هر {item.unit} (تومان)<Input inputMode="numeric" dir="ltr" className="mt-1 text-left" placeholder="۰" value={f.ship} onChange={e => setF({ ...f, ship: moneyInput(e.target.value) })} /></label>
          <label className="text-xs font-semibold">شرایط پرداخت<select className={`${sel} mt-1`} value={f.terms} onChange={e => setF({ ...f, terms: e.target.value })}>{Object.entries(paymentTerms).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-xs font-semibold">برند / کارخانه<Input className="mt-1" value={f.brand} onChange={e => setF({ ...f, brand: e.target.value })} placeholder="مثلاً فولاد ساوه" /></label>
        </div>
        <div className="text-xs font-semibold">اعتبار قیمت
          <div className="mt-1 flex flex-wrap gap-1">{validityPresets.map(d => <button type="button" key={d} onClick={() => setF({ ...f, days: d })} className={`rounded-full border px-3 py-1 ${f.days === d ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background'}`}>{fa(d)} روز</button>)}</div>
        </div>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={f.vat} onChange={e => setF({ ...f, vat: e.target.checked })} />قیمت شامل ۱۰٪ ارزش افزوده است (فاکتور رسمی)</label>
        <Input placeholder="توضیحات (موجودی، زمان تحویل…)" value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} />
        {previewLanded > 0 && <p className="text-xs">قیمت تمام‌شده: <strong className="tabular-nums">{fa(previewLanded)} تومان / {item.unit}</strong>{item.qty != null && <> · کل: <strong>{fa(Math.round(previewLanded * item.qty))} تومان</strong></>}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy} className="flex-1">{busy ? 'در حال ثبت…' : editingQuote ? 'ذخیرهٔ تغییرات' : 'ثبت قیمت'}</Button>
          {editingQuote && <Button type="button" variant="outline" disabled={busy} onClick={() => { setEditingQuote(null); setF(blank); }}>انصراف</Button>}
        </div>
      </form>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </DialogContent>
  </Dialog>;
}
