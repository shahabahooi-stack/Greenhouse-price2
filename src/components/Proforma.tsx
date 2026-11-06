import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Printer, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Inputs } from '@/lib/metrage';
import { proformaAmounts } from '@/lib/proforma';
import { companyConditions, companyDescriptions } from '@/lib/proforma-content';
import letterhead from '@/assets/proforma/letterhead.png.asset.json';
import footer from '@/assets/proforma/footer.png.asset.json';
import signature from '@/assets/proforma/signature.png.asset.json';
import watermark from '@/assets/proforma/watermark.jpg.asset.json';

const fa = (n: number, digits = 0) => new Intl.NumberFormat('fa-IR', { maximumFractionDigits: digits }).format(n);

export function Proforma({ p, prices, structureTotal, missing }: { p: Inputs; prices: Record<string, number>; structureTotal: number; missing: number }) {
  const [customer, setCustomer] = useState('');
  const [number, setNumber] = useState('');
  const [date, setDate] = useState('');
  const [payment, setPayment] = useState('نقد');
  const [descriptions, setDescriptions] = useState(companyDescriptions);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pages = useRef<HTMLDivElement>(null);
  useEffect(() => { setDate(new Intl.DateTimeFormat('fa-IR').format(new Date())); }, []);
  const amounts = useMemo(() => proformaAmounts(p, prices, structureTotal), [p, prices, structureTotal]);
  const incomplete = missing > 0 && prices['__invoice_structure'] === undefined;
  const ready = !incomplete && amounts.total > 0 && customer.trim().length > 0 && number.trim().length > 0;

  const exportPDF = async () => {
    if (!pages.current || !ready) return;
    setBusy(true); setError('');
    try {
      await document.fonts.ready;
      const [{ toPng, getFontEmbedCSS }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
      const elements = Array.from(pages.current.querySelectorAll<HTMLElement>('.invoice-page'));
      const first = elements[0];
      if (!first) throw new Error('No invoice pages');
      const fontEmbedCSS = await getFontEmbedCSS(first, { preferredFontFormat: 'woff2' });
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      for (const [index, element] of elements.entries()) {
        await Promise.all(Array.from(element.querySelectorAll('img')).map(img => img.decode()));
        const png = await toPng(element, { width: 794, height: 1123, pixelRatio: 2, fontEmbedCSS, style: { zoom: '1', margin: '0', boxShadow: 'none' } });
        if (index > 0) pdf.addPage();
        pdf.addImage(png, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
      }
      pdf.save(`پیش‌فاکتور-${number.replace(/[^\p{L}\p{N}-]/gu, '-')}.pdf`);
    } catch { setError('دریافت PDF انجام نشد؛ دوباره تلاش کنید یا از چاپ، گزینهٔ ذخیره PDF را انتخاب کنید.'); }
    finally { setBusy(false); }
  };

  const renderTable = (start: number, end: number, showTotal = false) => <table className="invoice-table">
    <colgroup><col className="invoice-col-name" /><col className="invoice-col-description" /><col className="invoice-col-area" /><col className="invoice-col-unit" /><col className="invoice-col-rate" /><col className="invoice-col-total" /></colgroup>
    <thead><tr><th>موارد</th><th>توضیحات</th><th>متراژ</th><th>واحد</th><th>قیمت واحد</th><th>قیمت کل (ریال)</th></tr></thead>
    <tbody>{amounts.rows.slice(start, end).map(row => <tr key={row.id}>
      <td>{row.title}</td><td className="invoice-description">{descriptions[row.id]}</td><td>{fa(amounts.squareMetres, 1)}</td><td>متر مربع<br />(m²)</td><td>{row.rate ? fa(row.rate) : '—'}</td><td>{row.rate ? fa(row.amount) : '—'}</td>
    </tr>)}{showTotal && <tr className="invoice-sum"><th colSpan={2}>جمع کل:</th><td>{fa(amounts.squareMetres, 1)}</td><td>متر مربع</td><td>{fa(amounts.unitTotal)}</td><td data-testid="invoice-total">{fa(amounts.total)}</td></tr>}</tbody>
  </table>;

  return <section className="min-w-0 space-y-5">
    <div className="invoice-controls space-y-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-xl font-bold">صدور پیش‌فاکتور</h2><div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!ready || busy} onClick={() => window.print()}><Printer />چاپ</Button>
        <Button disabled={!ready || busy} onClick={exportPDF}>{busy ? <LoaderCircle className="animate-spin" /> : <Download />}{busy ? 'آماده‌سازی PDF' : 'دریافت PDF'}</Button>
      </div></div>
      <div className="grid gap-3 sm:grid-cols-2">{[
        { label: 'نام کارفرما', value: customer, update: setCustomer }, { label: 'شماره پیش‌فاکتور', value: number, update: setNumber },
        { label: 'تاریخ', value: date, update: setDate }, { label: 'نحوه پرداخت', value: payment, update: setPayment },
      ].map(field => <label key={field.label} className="space-y-1 text-sm"><span>{field.label}</span><input className="w-full rounded-md border border-input bg-background px-3 py-2" value={field.value} onChange={e => field.update(e.target.value)} /></label>)}</div>
      <p className="text-sm text-muted-foreground">واحد مبالغ فرم رسمی: ریال · مساحت: {fa(amounts.squareMetres, 1)} متر مربع</p>
      {!ready && <p className="text-sm text-destructive" role="status">{incomplete ? 'قیمت مصالح کامل نیست؛ قیمت هر متر مربع را در تب قیمت ثبت کنید.' : amounts.total === 0 ? 'برای صدور، قیمت هر متر مربع را در تب قیمت ثبت کنید.' : 'نام کارفرما و شماره پیش‌فاکتور را وارد کنید.'}</p>}
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <details className="border-y border-border py-3"><summary className="cursor-pointer text-sm font-semibold">توضیحات اقلام — متن نمونه شرکت</summary><p className="my-3 text-sm text-muted-foreground">تعداد و مشخصات تجهیزات مربوط به نمونهٔ شرکت است؛ پیش از صدور با پروژهٔ فعلی تطبیق دهید.</p><div className="space-y-3">{amounts.rows.map(row => <label key={row.id} className="block space-y-1 text-sm"><span>{row.title}</span><textarea rows={row.id === 'structure' ? 6 : 3} className="w-full rounded-md border border-input bg-background p-2" value={descriptions[row.id]} onChange={e => setDescriptions(prev => ({ ...prev, [row.id]: e.target.value }))} /></label>)}</div></details>
    </div>
    <div className="invoice-preview" ref={pages}>
      {[0, 1, 2].map(page => <article className="invoice-page" key={page} aria-label={`صفحه ${fa(page + 1)} پیش‌فاکتور`}>
        <img className="invoice-letterhead" src={letterhead.url} alt="کیان کشت یاران توس — شرکت طراحی، ساخت و نصب سازه‌های گلخانه‌ای و شیدهاوس" />
        <img className="invoice-watermark" src={watermark.url} alt="" />
        <div className="invoice-body">
          {page === 0 ? <><div className="invoice-meta"><div>شماره: {number || '—'}<br />تاریخ: {date || '—'}<br />پیوست: ندارد</div><p>بسمه تعالی</p></div>
            <h3 className="invoice-title">پیشنهاد قیمت سازه {p.structure === 'spanish' ? 'گاتیک اسپانیا' : 'ایرانی'}</h3>
            <div className="invoice-customer">نام کارفرما: {customer || '—'}</div>
            <table className="invoice-specs"><thead><tr><th>متراژ (متر مربع)</th><th>تا ناودان (متر)</th><th>عرض دهانه (متر)</th><th>تعداد دهانه</th><th>طول دهانه (متر)</th><th>عرض کل (متر)</th></tr></thead><tbody><tr>{[amounts.squareMetres, p.columnHeight, p.width, p.spans, p.length, p.spans * p.width].map((v, i) => <td key={i}>{fa(v, 1)}</td>)}</tr></tbody></table>
            <p className="invoice-payment">سازه و متعلقات اعلام نیاز شده · پرداخت: {payment} · واحد پول: ریال</p>
            {renderTable(0, 1)}</> : page === 1 ? renderTable(1, 9, true) : <><ul className="invoice-conditions">{companyConditions.map(text => <li key={text}>{text}</li>)}</ul><div className="invoice-signature"><p>با تشکر: شهاب الدین آهوئی</p><img src={signature.url} alt="امضای شهاب الدین آهوئی" /></div></>}
        </div>
        <img className="invoice-footer" src={footer.url} alt="نشانی، تلفن و اطلاعات تماس شرکت کیان کشت یاران توس" />
      </article>)}
    </div>
  </section>;
}