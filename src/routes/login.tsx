import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { lovable } from '@/integrations/lovable';
import { supabase } from '@/integrations/supabase/client';
import { oauthReturnPath } from '@/lib/oauth-return-path';
import companyLogo from '@/assets/proforma/company-logo.png.asset.json';
import '@lovable.dev/cloud-auth-js/styles.css';

export const Route = createFileRoute('/login')({
  validateSearch: (s: Record<string, unknown>) => ({ next: oauthReturnPath(s['next']) }),
  head: () => ({ meta: [
    { title: 'ورود برای اتصال دستیار | متره‌یار کیان کشت' },
    { name: 'description', content: 'ورود امن به حساب متره‌یار برای تأیید اتصال دستیار.' },
    { property: 'og:title', content: 'ورود امن به متره‌یار کیان کشت' },
    { property: 'og:description', content: 'ورود به حساب پیش از تأیید اتصال دستیار.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Login,
});
function Login() {
  const { next } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function login(provider: 'google' | 'lovable') {
    setBusy(true); setError('');
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: new URL(next, window.location.origin).href });
      if (result.error) throw result.error;
      const { data } = await supabase.auth.getSession();
      if (data.session) window.location.assign(next);
    } catch { setError('ورود انجام نشد؛ دوباره تلاش کنید.'); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-lg space-y-6 px-5 py-10">
    <img src={companyLogo.url} alt="کیان کشت یاران توس" className="h-20 w-40 object-contain" />
    <h1 className="font-display text-2xl font-bold text-primary">ورود به متره‌یار</h1>
    <p>برای بررسی درخواست اتصال دستیار، وارد حساب خود شوید.</p>
    <div className="flex flex-wrap gap-3">
      <Button className="lovable-auth-button" variant="outline" disabled={busy} onClick={() => login('lovable')}>Continue with Lovable</Button>
      <Button variant="outline" disabled={busy} onClick={() => login('google')}>ادامه با Google</Button>
    </div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </main>;
}