import { useEffect, useRef, useState } from 'react';
import { ScanSearch, Square, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { reviewSnapshot } from '@/lib/ai-review';
import type { Inputs } from '@/lib/metrage';
import type { QuoteResult } from '@/lib/workbook-metrage';

export function AiReview({ p, prices, quote }: { p: Inputs; prices: Record<string, number>; quote: QuoteResult }) {
  const [signedIn, setSignedIn] = useState(false);
  const [notes, setNotes] = useState('');
  const [report, setReport] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState('');
  const abort = useRef<AbortController | null>(null);
  const snapshot = reviewSnapshot(p, prices, quote);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session)));
    return () => { data.subscription.unsubscribe(); abort.current?.abort(); };
  }, []);
  const review = async () => {
    setReport(''); setError(''); setBusy(true); setSubmitted(snapshot);
    const controller = new AbortController(); abort.current = controller;
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) { setSignedIn(false); return; }
      const response = await fetch('/api/ai-review', { method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify({ snapshot, notes }) });
      if (!response.ok) { const body = await response.json(); setError(body.error ?? 'بازبینی در دسترس نیست.'); return; }
      const reader = response.body?.getReader(); if (!reader) throw new Error('missing response');
      const decoder = new TextDecoder(); let buffer = '';
      while (true) {
        const chunk = await reader.read(); if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        const lines = buffer.split('\n'); buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.text) setReport(previous => previous + event.text);
          if (event.error) setError(event.error);
        }
      }
    } catch { setError(controller.signal.aborted ? 'بازبینی متوقف شد؛ گزارش ممکن است ناقص باشد.' : 'ارتباط بازبینی برقرار نشد.'); }
    finally { setBusy(false); abort.current = null; }
  };
  return <section className="space-y-4 border-y border-border py-5" aria-label="بازبینی هوشمند">
    <h2 className="flex items-center gap-2 font-display text-lg font-bold"><ScanSearch className="size-5 text-primary" />بازبینی هوشمند قیمت‌گذاری</h2>
    <p className="text-sm text-muted-foreground">بررسی کمکی، نه تأیید نهایی مهندسی. قیمت‌ها و متره بدون تغییر باقی می‌مانند.</p>
    <div className="flex flex-wrap gap-4 text-sm"><span>{quote.groups.length} گروه مصالح</span><span>{new Intl.NumberFormat('fa-IR').format(quote.squareMetres)} متر مربع</span><span>مبالغ: هزار تومان</span></div>
    <label className="block space-y-2 text-sm"><span>یادداشت کارشناس</span><textarea value={notes} maxLength={2000} disabled={busy} onChange={e => setNotes(e.target.value)} rows={3} className="w-full rounded-md border border-input bg-background p-3" /></label>
    <p className="text-xs text-muted-foreground">با شروع بازبینی، مشخصات گلخانه، ریزمتره و قیمت‌های ثبت‌شده برای بررسی به سرویس هوش مصنوعی ارسال می‌شود؛ هر بررسی هزینه مصرف هوش مصنوعی دارد.</p>
    {!signedIn
      ? <p className="text-sm text-muted-foreground">برای بازبینی هوشمند ابتدا از صفحهٔ ورود وارد سامانه شوید.</p>
      : <div className="flex gap-2"><Button disabled={busy || !quote.groups.length} onClick={review}>{busy ? <LoaderCircle className="animate-spin" /> : <ScanSearch />}{busy ? 'در حال بازبینی…' : 'شروع بازبینی'}</Button>{busy && <Button variant="outline" onClick={() => abort.current?.abort()}><Square />توقف</Button>}</div>}
    {submitted && submitted !== snapshot && <p className="text-sm text-destructive">مشخصات یا قیمت‌ها تغییر کرده‌اند؛ گزارش مربوط به اطلاعات قبلی است.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {report && <div className="whitespace-pre-wrap break-words border-r-2 border-primary pr-4 text-sm leading-7" aria-label="گزارش بازبینی">{report}</div>}
  </section>;
}
