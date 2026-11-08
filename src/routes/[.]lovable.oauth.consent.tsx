import { createFileRoute, redirect } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import companyLogo from '@/assets/proforma/company-logo.png.asset.json';

export const Route = createFileRoute('/.lovable/oauth/consent')({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({ authorization_id: typeof s['authorization_id'] === 'string' ? s['authorization_id'] : '' }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error('شناسه درخواست اتصال موجود نیست. اتصال را دوباره از دستیار شروع کنید.');
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error('بررسی حساب انجام نشد؛ دوباره تلاش کنید.');
    if (!data.session) throw redirect({ to: '/login', search: { next: location.pathname + location.searchStr + location.hash } });
  },
  loader: async ({ location }) => {
    const id = new URLSearchParams(location.searchStr).get('authorization_id');
    if (!id) throw new Error('درخواست اتصال معتبر نیست.');
    const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id);
    if (error || !data) throw new Error('درخواست اتصال نامعتبر یا منقضی شده است؛ اتصال را دوباره از دستیار شروع کنید.');
    if ('redirect_url' in data && data.redirect_url) throw redirect({ href: data.redirect_url });
    return data;
  },
  head: () => ({ meta: [
    { title: 'تأیید اتصال دستیار | متره‌یار کیان کشت' },
    { name: 'description', content: 'بررسی و تأیید یا رد دسترسی دستیار به ابزارهای متره‌یار.' },
    { property: 'og:title', content: 'تأیید اتصال دستیار به متره‌یار کیان کشت' },
    { property: 'og:description', content: 'اتصال امن با تأیید صاحب حساب و حفظ محدودیت‌های دسترسی.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  pendingComponent: () => <main className="p-8" role="status">در حال بررسی درخواست اتصال…</main>,
  errorComponent: ({ error }) => <main className="mx-auto max-w-lg space-y-4 p-8"><img src={companyLogo.url} alt="کیان کشت یاران توس" className="h-20 w-40 object-contain" /><h1 className="font-bold text-primary">اتصال انجام نشد</h1><p role="alert" className="text-destructive">{error instanceof Error ? error.message : 'درخواست اتصال قابل بررسی نیست.'}</p><Button variant="outline" onClick={() => window.location.reload()}>تلاش دوباره</Button></main>,
  component: Consent,
});
function Consent() {
  const details = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if ('redirect_url' in details) return <main className="p-8">در حال بازگشت به دستیار…</main>;
  async function decide(approve: boolean) {
    setBusy(true); setError('');
    try {
      const result = approve ? await supabase.auth.oauth.approveAuthorization(authorization_id) : await supabase.auth.oauth.denyAuthorization(authorization_id);
      if (result.error || !result.data?.redirect_url) throw new Error('failed');
      window.location.assign(result.data.redirect_url);
    } catch { setError(approve ? 'تأیید اتصال انجام نشد؛ دوباره تلاش کنید.' : 'لغو اتصال انجام نشد؛ دوباره تلاش کنید.'); setBusy(false); }
  }
  return <main className="mx-auto max-w-lg space-y-5 px-5 py-10">
    <img src={companyLogo.url} alt="کیان کشت یاران توس" className="h-20 w-40 object-contain" />
    <h1 className="font-display text-xl font-bold text-primary">اتصال {details.client.name} به متره‌یار</h1>
    <p>حساب: <bdi>{details.user.email}</bdi></p>
    <p>این دستیار می‌تواند ابزارهای فعال سامانه را با حساب شما فراخوانی کند.</p>
    <p className="break-all text-sm text-muted-foreground">آدرس بازگشت: <bdi>{details.redirect_uri}</bdi></p>
    <ul className="list-inside list-disc space-y-2 text-sm">{details.scope.split(' ').filter(Boolean).map(scope => <li key={scope}>{scope === 'openid' ? 'شناسه حساب شما' : scope === 'email' ? 'آدرس ایمیل شما' : scope === 'profile' ? 'اطلاعات پایه حساب شما' : `دسترسی اضافی درخواستی: ${scope}`}</li>)}</ul>
    <p className="text-sm">ابزارها: بررسی ابعاد و هندسهٔ گلخانه؛ بدون دسترسی به قیمت‌های ذخیره‌شده روی دستگاه.</p>
    <p className="text-sm text-muted-foreground">این اتصال محدودیت‌های دسترسی سامانه را تغییر نمی‌دهد و مجوز صدور پیش‌فاکتور نیست.</p>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <div className="flex gap-3"><Button disabled={busy} onClick={() => decide(true)}>تأیید اتصال</Button><Button variant="outline" disabled={busy} onClick={() => decide(false)}>لغو اتصال</Button></div>
  </main>;
}