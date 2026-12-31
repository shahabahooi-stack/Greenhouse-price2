import { useMemo, useState } from 'react';
import { ClipboardCheck, Download, Printer, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { padBlockSummary, pieceSummary, purchaseCsv, purchaseItems, purchaseListNote, purchaseText, sheetSummary } from '@/lib/purchase-list';
import type { QuoteResult } from '@/lib/workbook-metrage';
import type { Inputs } from '@/lib/metrage';
import { totalLength } from '@/lib/greenhouse-layout';
import { metalLabels } from '@/lib/metal-material';
import { usePortalAuth } from '@/components/portal/auth-context';
import { QuotePanel, type QuoteItem } from '@/components/suppliers/QuotePanel';
import { useWebMCP } from 'use-webmcp-tool';
import { runWebMCPTool } from '@/lib/webmcp-telemetry';

const fa = (n: number) => new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 6 }).format(n);
function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function PurchaseList({ p, quote }: { p: Inputs; quote: QuoteResult }) {
  const [project, setProject] = useState('');
  const [feedback, setFeedback] = useState('');
  const auth = usePortalAuth();
  const [quoteItem, setQuoteItem] = useState<QuoteItem | null>(null);
  const items = useMemo(() => purchaseItems(quote), [quote]);
  const basis = quote.v38 ? 'v38' : 'legacy';
  const sections = [...new Set(items.map(item => item.section))];
  const specs = `${fa(p.spans)} دهانه × ${fa(p.width)} متر · طول کل ${fa(totalLength(p))} متر · ارتفاع ${fa(p.columnHeight)} متر · ${metalLabels[quote.metalType]}`;
  const summary = [project.trim(), specs].filter(Boolean).join(' | ');
  const text = purchaseText(items, summary, quote.issues, basis);
  useWebMCP({
    name: 'read_purchase_list',
    description: 'Read the aggregated goods and their uses currently shown in the purchase list, including unresolved metrage warnings; does not send or export anything.',
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () => runWebMCPTool('read_purchase_list', () => [summary,
      ...items.map(item => `${item.id}: ${item.title} — ${item.qty} ${item.unit}${item.pieces.length ? `؛ ${pieceSummary(item.pieces)}` : ''}${item.sheets ? `؛ ${sheetSummary(item.sheets)}` : ''}${padBlockSummary(item.padRollHeight, item.qty) ? `؛ ${padBlockSummary(item.padRollHeight, item.qty)}` : ''}؛ محل مصرف: ${item.uses.join('؛ ')}`),
      ...quote.issues.map(issue => `هشدار: ${issue}`), `${purchaseListNote(basis)} مجوز خرید نهایی نیست.`].join('\n')),
  });
  const share = async () => {
    setFeedback('');
    try {
      const file = new File([text], 'لیست-خرید-گلخانه.txt', { type: 'text/plain;charset=utf-8' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'لیست خرید گلخانه' });
      } else if (navigator.share) {
        await navigator.share({ title: 'لیست خرید گلخانه', text });
      } else {
        await navigator.clipboard.writeText(text);
        setFeedback('لیست خرید کپی شد؛ آماده ارسال برای کارپرداز است.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      download(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'لیست-خرید-گلخانه.txt');
      setFeedback('فایل متنی لیست خرید آماده ارسال است.');
    }
  };

  return <section className="purchase-main mx-auto max-w-6xl px-4 py-6">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 print:hidden">
      <div><h2 className="flex items-center gap-2 font-display text-xl font-bold text-primary"><ClipboardCheck className="size-6" />لیست خرید پروژه</h2>
        <label className="mt-4 block text-sm font-semibold">نام پروژه / کارفرما<Input aria-label="نام پروژه / کارفرما" value={project} onChange={event => setProject(event.target.value)} className="mt-2 w-full sm:w-80" /></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!items.length} onClick={() => window.print()}><Printer className="size-4" />چاپ / PDF</Button>
        <Button variant="outline" disabled={!items.length} onClick={() => download(new Blob([purchaseCsv(items, summary, quote.issues, basis)], { type: 'text/csv;charset=utf-8' }), 'لیست-خرید-گلخانه.csv')}><Download className="size-4" />دریافت جدول</Button>
        <Button disabled={!items.length} onClick={share}><Share2 className="size-4" />ارسال به کارپرداز</Button>
      </div>
      {feedback && <p role="status" className="w-full text-sm text-primary">{feedback}</p>}
    </div>
    <div className="purchase-document space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-primary pb-4">
        <div><h3 className="font-display text-xl font-bold">لیست خرید مصالح و تجهیزات</h3><p className="mt-2 font-semibold">{project.trim() || 'پروژه گلخانه'}</p><p className="mt-1 text-sm">{specs}</p></div>
        <img src="/icons/kk-emblem-192.png" alt="کیان کشت یاران توس" width={160} height={80} className="h-20 w-40 object-contain" />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm"><span>تعداد اقلام خرید: <strong>{fa(items.length)}</strong></span><span>تاریخ تهیه: {new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'Asia/Tehran', dateStyle: 'medium' }).format(new Date())}</span><span className={quote.issues.length ? 'font-bold text-destructive' : 'text-muted-foreground'}>{quote.issues.length ? 'پیش‌نویس — نیازمند بازبینی متره' : 'بر اساس متره فعلی'}</span></div>
      {quote.issues.length > 0 && <div role="alert" className="border-r-4 border-destructive bg-card p-4 text-sm"><h4 className="font-bold text-destructive">این فهرست هنوز مبنای خرید نهایی نیست</h4><ul className="mt-2 list-inside list-disc space-y-1">{quote.issues.map(issue => <li key={issue}>{issue}</li>)}</ul></div>}
      <p className="text-sm text-muted-foreground">{basis === 'v38' ? purchaseListNote(basis) : 'مقادیر بر اساس مترهٔ مسیر قدیمی هستند؛ ورق اتصالات با حدود ۱۰٪ پرت تولید لحاظ شده است. تعداد قطعه‌ها بر اساس اندازهٔ هر المان در محاسبات است. تعداد شیت ورق بر اساس شیت ۱×۲ متر است. مقدار اقلام شمارشی (عدد، قطعه، دستگاه و شاخه) و مقادیر کیلویی به عدد کامل و به سمت بالا گرد شده‌اند تا خرید کم نیاید؛ مقادیر متری و متر مربعی دست‌نخورده مانده‌اند. پد سلولزی در بلوک‌های ۶۰ سانتی نیز شمارش شده است.'}</p>
      {auth && <p className="text-xs text-muted-foreground">بخش قیمت تأمین‌کنندگان فقط برای ثبت و مقایسهٔ قیمت‌هاست و پیام استعلامی برای تأمین‌کننده ارسال نمی‌کند.</p>}
      {!items.length && <p className="py-12 text-center text-muted-foreground">مصالحی برای خرید انتخاب نشده است.</p>}
      {sections.flatMap(section => {
        const sectionRows = items.filter(item => item.section === section);
        const titles = [...new Set(sectionRows.map(item => item.sectionTitle))];
        return titles.map(title => {
        const rows = sectionRows.filter(item => item.sectionTitle === title);
        return <section key={`${section}:${title}`} className="purchase-section">
          <h4 className="border-b border-border bg-secondary px-3 py-3 font-bold">{title}</h4>
          <table className="purchase-table w-full table-fixed border-collapse text-sm">
            <thead><tr className="border-b border-border text-muted-foreground"><th className="w-10 px-2 py-3 text-right">ردیف</th><th className="px-3 py-3 text-right">شرح کالا</th><th className="w-24 px-2 py-3 text-center sm:w-32">مقدار</th><th className="w-16 px-2 py-3 text-center sm:w-24">واحد</th></tr></thead>
            <tbody>{rows.map(item => <tr key={item.id} className="border-b border-border align-top"><td className="px-2 py-3 tabular-nums">{fa(items.indexOf(item) + 1)}</td><td className="break-words px-3 py-3"><p className="font-semibold">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">محل مصرف: {item.uses.join('؛ ')}</p><details className="mt-1 text-xs text-muted-foreground print:hidden"><summary className="cursor-pointer">مراجع مقدار</summary>{item.sources.map(source => <p key={source} className="mt-1 break-words">{source}</p>)}</details></td><td dir="auto" className="break-words px-2 py-3 text-center font-bold tabular-nums">{fa(item.qty)}{(() => { const parts = [item.pieces.length > 0 ? pieceSummary(item.pieces) : '', item.sheets ? sheetSummary(item.sheets) : '', padBlockSummary(item.padRollHeight, item.qty)].filter(Boolean); return parts.length ? <p className="mt-1 text-xs font-normal text-muted-foreground text-right">{parts.join(' / ')}</p> : null; })()}</td><td className="break-words px-2 py-3 text-center">{item.unit}{auth && <button type="button" title="پیام برای تأمین‌کننده ارسال نمی‌شود؛ فقط ثبت و مقایسهٔ قیمت‌هاست." onClick={() => setQuoteItem({ key: item.title, title: item.title, unit: item.unit, section: item.section, qty: item.qty })} className="mt-2 block w-full rounded-md border border-primary/40 px-1 py-1 text-xs font-semibold text-primary hover:bg-primary/10 print:hidden">قیمت تأمین‌کنندگان</button>}</td></tr>)}</tbody>
          </table>
        </section>;
        });
      })}
      {auth && <QuotePanel item={quoteItem} role={auth.role} open={quoteItem !== null} onOpenChange={o => !o && setQuoteItem(null)} />}
      {items.length > 0 && <div className="flex flex-wrap justify-between gap-6 border-t border-border pt-6 text-sm"><span>تهیه‌کننده: ………………………</span><span>کارپرداز: ………………………</span><span>تأیید خرید: ………………………</span></div>}
    </div>
  </section>;
}
